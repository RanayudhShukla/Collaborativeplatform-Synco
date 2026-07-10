import { useEffect, useRef, useState } from 'react';
import type { CRDTChar, CRDTOperation, CRDTPosition } from '../shared/types';
import {
  applyOperations,
  crdtToText,
  findCharIndex,
  findInsertIndex,
  generatePositionBetween,
} from '../shared/crdt';
import { useSocketStore } from '../store/socket';
import { useWorkspaceStore } from '../store/workspace';

interface TextDiff {
  start: number;
  deletedCount: number;
  insertedText: string;
}

function computeTextDiff(oldText: string, newText: string): TextDiff {
  let start = 0;
  while (start < oldText.length && start < newText.length && oldText[start] === newText[start]) {
    start++;
  }

  let oldEnd = oldText.length - 1;
  let newEnd = newText.length - 1;
  while (oldEnd >= start && newEnd >= start && oldText[oldEnd] === newText[newEnd]) {
    oldEnd--;
    newEnd--;
  }

  const deletedCount = oldEnd - start + 1;
  const insertedText = newText.substring(start, newEnd + 1);

  return { start, deletedCount: Math.max(0, deletedCount), insertedText };
}

export const useCRDT = (documentId: string, siteId: string) => {
  const { socket, joinDocumentRoom, leaveDocumentRoom } = useSocketStore();
  const { currentDocument, fetchDocument } = useWorkspaceStore();
  
  const [text, setText] = useState<string>('');
  const crdtStateRef = useRef<CRDTChar[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Initialize Document
  useEffect(() => {
    if (!documentId) return;

    // Fetch full document including crdtState and content
    fetchDocument(documentId).then((doc) => {
      if (doc) {
        crdtStateRef.current = doc.crdtState || [];
        setText(doc.content || '');
      }
    });

    joinDocumentRoom(documentId);

    return () => {
      leaveDocumentRoom(documentId);
    };
  }, [documentId, fetchDocument, joinDocumentRoom, leaveDocumentRoom]);

  // Handle incoming remote edits
  useEffect(() => {
    if (!socket || !documentId) return;

    const handleRemoteEdit = (payload: { operations: CRDTOperation[] }) => {
      const textarea = textareaRef.current;
      
      let selectionStart = textarea ? textarea.selectionStart : 0;
      let selectionEnd = textarea ? textarea.selectionEnd : 0;

      // Adjust cursor index for each operation
      const state = crdtStateRef.current;
      let adjustedStart = selectionStart;
      let adjustedEnd = selectionEnd;

      for (const op of payload.operations) {
        if (op.type === 'insert') {
          const insertIdx = findInsertIndex(state, op.position);
          if (insertIdx <= selectionStart) {
            adjustedStart++;
          }
          if (insertIdx <= selectionEnd) {
            adjustedEnd++;
          }
        } else if (op.type === 'delete') {
          const deleteIdx = findCharIndex(state, op.position);
          if (deleteIdx !== -1) {
            if (deleteIdx < selectionStart) {
              adjustedStart--;
            }
            if (deleteIdx < selectionEnd) {
              adjustedEnd--;
            }
          }
        }
      }

      // Apply the remote operation to local crdtState
      const newState = applyOperations(state, payload.operations);
      crdtStateRef.current = newState;
      
      const newText = crdtToText(newState);
      setText(newText);

      // Restore cursor position in next tick
      if (textarea) {
        setTimeout(() => {
          textarea.setSelectionRange(adjustedStart, adjustedEnd);
        }, 0);
      }
    };

    socket.on('crdt_edit', handleRemoteEdit);

    return () => {
      socket.off('crdt_edit', handleRemoteEdit);
    };
  }, [socket, documentId]);

  // Handle local text changes
  const handleLocalChange = (newVal: string) => {
    const oldText = text;
    const diff = computeTextDiff(oldText, newVal);

    if (diff.deletedCount === 0 && diff.insertedText.length === 0) return;

    const operations: CRDTOperation[] = [];
    const localCrdt = [...crdtStateRef.current];

    // 1. Process Deletions
    for (let i = 0; i < diff.deletedCount; i++) {
      const charToDelete = localCrdt[diff.start];
      if (charToDelete) {
        operations.push({
          type: 'delete',
          position: charToDelete.position,
        });
        localCrdt.splice(diff.start, 1);
      }
    }

    // 2. Process Insertions
    for (let i = 0; i < diff.insertedText.length; i++) {
      const char = diff.insertedText[i];
      const insertIdx = diff.start + i;

      const posBefore = localCrdt[insertIdx - 1]?.position.pos || [0];
      const posAfter = localCrdt[insertIdx]?.position.pos || [1000000];

      const newPosition = generatePositionBetween(posBefore, posAfter, siteId);
      
      const newChar: CRDTChar = {
        char,
        position: newPosition,
      };

      operations.push({
        type: 'insert',
        char,
        position: newPosition,
      });

      localCrdt.splice(insertIdx, 0, newChar);
    }

    // Update references & local state
    crdtStateRef.current = localCrdt;
    setText(newVal);

    // Broadcast edits to server via Socket
    if (socket) {
      socket.emit('crdt_edit', {
        documentId,
        operations,
      });
    }
  };

  return {
    text,
    handleLocalChange,
    textareaRef,
  };
};
