/**
 * [INPUT]: 依赖 @xyflow/react Node/Edge、@/types CanvasNodeData
 * [OUTPUT]: 对外提供 elementsToFlow（SOURCE: F3/Mh + Ote 边构建）
 * [POS]: 模板 API elements → React Flow 图，供预览弹窗与画布导入共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData, NodeKind } from '@/types';
import type { NodeGenerateSettings } from '@/types/canvasModels';

/** SOURCE: /api/canvas/templates/public/:id 返回的 element 条目 */
export interface TemplateApiElement {
  id: string;
  parentId?: string;
  type: 'image' | 'video' | 'text' | 'group';
  nodeStatus?: number;
  name?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  targets?: string[] | null;
  /** 原站 element 处理态：0 Processing / 3 Ready */
  status?: number;
  data?: {
    images?: Array<{ url?: string }>;
    videos?: Array<{ url?: string }>;
    contents?: Array<{ text?: string }>;
  };
  tmpParams?: { prompt?: string; model?: string; count?: number; [key: string]: unknown };
}

export interface TemplatePublicDetail {
  info: {
    id: string;
    name: string;
    description?: string;
  };
  elements: TemplateApiElement[];
}

const NODE_TYPE_MAP: Record<TemplateApiElement['type'], NodeKind> = {
  image: 'imageNode',
  video: 'videoNode',
  text: 'textNode',
  group: 'groupNode',
};

const DATA_TYPE_MAP: Record<TemplateApiElement['type'], CanvasNodeData['type']> = {
  image: 'image',
  video: 'video',
  text: 'text',
  group: 'group',
};

/** SOURCE: rn — InitializingInput=1, InitializingOutput=3 */
function mapNodeStatus(status?: number): CanvasNodeData['nodeStatus'] {
  if (status === 1) return 'input';
  if (status === 3) return 'output';
  return undefined;
}

function apiElementToNode(
  el: TemplateApiElement,
  interactive: boolean,
): Node<CanvasNodeData> {
  const flowType = NODE_TYPE_MAP[el.type];
  const imageUrl = el.data?.images?.[0]?.url;
  const videoUrl = el.data?.videos?.[0]?.url;
  const textContent = el.data?.contents?.[0]?.text;
  const parentId = el.parentId && el.parentId !== '0' ? el.parentId : undefined;
  const tmp = el.tmpParams;
  const genSettings: NodeGenerateSettings | undefined = tmp
    ? {
        model: typeof tmp.model === 'string' ? tmp.model : undefined,
        count: typeof tmp.count === 'number' ? tmp.count : undefined,
        params: Object.fromEntries(
          Object.entries(tmp)
            .filter(([k, v]) => !['prompt', 'model', 'count'].includes(k) && (typeof v === 'string' || typeof v === 'number')),
        ) as Record<string, string | number>,
      }
    : undefined;

  return {
    id: el.id,
    type: flowType,
    parentId,
    position: { x: el.x ?? 0, y: el.y ?? 0 },
    width: el.width,
    height: el.height,
    zIndex: el.zIndex,
    style:
      el.type === 'group'
        ? { width: el.width, height: el.height, zIndex: -1 }
        : undefined,
    draggable: interactive,
    selectable: interactive,
    connectable: interactive,
    data: {
      type: DATA_TYPE_MAP[el.type],
      label: el.name ?? '未命名',
      imageUrl,
      videoUrl,
      prompt: textContent ?? (typeof tmp?.prompt === 'string' ? tmp.prompt : undefined),
      genSettings,
      nodeStatus: mapNodeStatus(el.nodeStatus),
      width: el.width,
      height: el.height,
    },
  };
}

function buildEdges(elements: TemplateApiElement[]): Edge[] {
  const seen = new Set<string>();
  const edges: Edge[] = [];
  for (const el of elements) {
    if (!Array.isArray(el.targets)) continue;
    for (const target of el.targets) {
      const id = `${el.id}->${target}`;
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push({
        id,
        source: el.id,
        target,
        type: 'customEdge',
        animated: true,
      });
    }
  }
  return edges;
}

/** SOURCE: Ote — 父节点在前、子节点在后 */
export function elementsToFlow(
  elements: TemplateApiElement[],
  options: { interactive?: boolean } = {},
): { nodes: Node<CanvasNodeData>[]; edges: Edge[] } {
  const interactive = options.interactive ?? false;
  if (!elements.length) return { nodes: [], edges: [] };

  const nodes = elements.map((el) => apiElementToNode(el, interactive));
  const parents = nodes.filter((n) => !n.parentId);
  const children = nodes.filter((n) => n.parentId);
  return {
    nodes: [...parents, ...children],
    edges: buildEdges(elements),
  };
}
