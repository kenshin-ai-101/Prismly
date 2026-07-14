/**
 * [INPUT]: 依赖 canvasHistoryTypes 的 CanvasHistoryOperation
 * [OUTPUT]: 对外提供 canvasHistoryManager 单例（record / undo / redo 栈）
 * [POS]: 画布历史栈内存态，对齐原站 ln = new sZ；undo/redo 期间禁止 record
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { CanvasHistoryOperation } from '@/utils/canvasHistoryTypes';

const DEFAULT_MAX_STACK = 10;

function createOpId() {
  return `op_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

class CanvasHistoryManager {
  private undoStack: CanvasHistoryOperation[] = [];
  private redoStack: CanvasHistoryOperation[] = [];
  private maxStackSize: number;
  private undoRedoInProgress = false;

  constructor(maxStackSize = DEFAULT_MAX_STACK) {
    this.maxStackSize = maxStackSize;
  }

  record(op: Omit<CanvasHistoryOperation, 'id' | 'timestamp'>) {
    if (this.undoRedoInProgress) return;
    if (!op.elements.length && !op.connections.length) return;

    const entry: CanvasHistoryOperation = {
      id: createOpId(),
      timestamp: Date.now(),
      ...op,
    };
    this.undoStack.push(entry);
    if (this.undoStack.length > this.maxStackSize) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  getUndoOperation() {
    return this.undoStack[this.undoStack.length - 1];
  }

  getRedoOperation() {
    return this.redoStack[this.redoStack.length - 1];
  }

  moveToRedoStack(op: CanvasHistoryOperation) {
    const idx = this.undoStack.findIndex((item) => item.id === op.id);
    if (idx !== -1) this.undoStack.splice(idx, 1);
    this.redoStack.push(op);
  }

  moveToUndoStack(op: CanvasHistoryOperation) {
    const idx = this.redoStack.findIndex((item) => item.id === op.id);
    if (idx !== -1) this.redoStack.splice(idx, 1);
    this.undoStack.push(op);
    if (this.undoStack.length > this.maxStackSize) {
      this.undoStack.shift();
    }
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  setUndoRedoInProgress(value: boolean) {
    this.undoRedoInProgress = value;
  }

  isInProgress() {
    return this.undoRedoInProgress;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }
}

export const canvasHistoryManager = new CanvasHistoryManager();
