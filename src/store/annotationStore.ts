/**
 * [INPUT]: 依赖 zustand、annotationManager、@/types/annotation
 * [OUTPUT]: 对外提供 useAnnotationStore（annotations / highlight / CRUD）
 * [POS]: store 层标注运行时态，对齐原站 canvasAnnotations Redux slice
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import type { CanvasAnnotation, CreateAnnotationInput } from '@/types/annotation';
import { annotationManager } from '@/utils/annotationManager';

interface AnnotationStore {
  annotations: CanvasAnnotation[];
  highlightedId: string | null;
  createAnnotation: (input: CreateAnnotationInput) => CanvasAnnotation | null;
  updateAnnotation: (
    id: string,
    updates: Parameters<typeof annotationManager.updateAnnotation>[1],
  ) => void;
  deleteAnnotation: (id: string) => void;
  deleteAnnotationsByImageId: (elementId: string) => void;
  highlightAnnotation: (id: string | null) => void;
  clearAnnotations: () => void;
}

function syncFromManager(
  highlightedId: string | null = null,
): Pick<AnnotationStore, 'annotations' | 'highlightedId'> {
  return {
    annotations: annotationManager.getAllAnnotations(),
    highlightedId,
  };
}

export const useAnnotationStore = create<AnnotationStore>((set, get) => ({
  annotations: [],
  highlightedId: null,

  createAnnotation: (input) => {
    try {
      const created = annotationManager.createAnnotation(input);
      set(syncFromManager(created.id));
      return created;
    } catch (err) {
      console.error('Failed to create annotation:', err);
      return null;
    }
  },

  updateAnnotation: (id, updates) => {
    try {
      annotationManager.updateAnnotation(id, updates);
      set({ annotations: annotationManager.getAllAnnotations() });
    } catch (err) {
      console.error('Failed to update annotation:', err);
    }
  },

  deleteAnnotation: (id) => {
    try {
      annotationManager.deleteAnnotation(id);
      const highlightedId = get().highlightedId === id ? null : get().highlightedId;
      set(syncFromManager(highlightedId));
    } catch (err) {
      console.error('Failed to delete annotation:', err);
    }
  },

  deleteAnnotationsByImageId: (elementId) => {
    annotationManager.deleteAnnotationsByImageId(elementId);
    const still = annotationManager.getAnnotation(get().highlightedId || '');
    set(syncFromManager(still ? get().highlightedId : null));
  },

  highlightAnnotation: (id) => set({ highlightedId: id }),

  clearAnnotations: () => {
    annotationManager.clear();
    set({ annotations: [], highlightedId: null });
  },
}));
