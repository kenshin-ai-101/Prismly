/**
 * [INPUT]: 依赖 @xyflow/react Node/Edge、@/types CanvasNodeData
 * [OUTPUT]: 对外提供 elementsToFlow、flowToElements、nodeToApiElement（SOURCE: F3/Mh/D5 + Ote）
 * [POS]: 原站 canvas element ↔ React Flow 双向转换；node.data.apiElement 保留完整 round-trip（含 originalWidth/Height）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData, NodeKind } from '@/types';
import type { NodeGenerateSettings } from '@/types/canvasModels';

/** SOURCE: /api/canvas/templates/public/:id 与 /canvas/elements 返回的 element 条目 */
export interface TemplateApiElement {
  id: string;
  parentId?: string;
  tmplId?: string;
  /** 画布实例 import 后原站字段，对应模板 id */
  templateSource?: string;
  feeRate?: number;
  type: 'image' | 'video' | 'text' | 'group';
  nodeStatus?: number;
  name?: string;
  rotation?: number;
  x?: number;
  y?: number;
  scaleX?: number;
  scaleY?: number;
  originalWidth?: number;
  originalHeight?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  visible?: boolean;
  isDelete?: boolean;
  /** 原站 element 处理态：-1 Preparing / 0 InQueue / 2 Processing / 3 Success … */
  status?: number;
  /** 原站 element.tasks — 异步任务引用列表 */
  tasks?: Array<{
    id?: string;
    type: number;
    status: number;
    params?: Record<string, unknown>;
    error?: string;
  }>;
  targets?: string[] | null;
  sources?: string[] | null;
  data?: {
    images?: Array<{ url?: string; [key: string]: unknown }>;
    videos?: Array<{ url?: string; [key: string]: unknown }>;
    contents?: Array<{ text?: string; [key: string]: unknown }>;
    [key: string]: unknown;
  };
  tmpParams?: Record<string, unknown>;
  tmpData?: unknown;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface TemplatePublicDetail {
  info: {
    id: string;
    name: string;
    description?: string;
    [key: string]: unknown;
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

const FLOW_TO_API_TYPE: Record<CanvasNodeData['type'], TemplateApiElement['type']> = {
  image: 'image',
  video: 'video',
  text: 'text',
  group: 'group',
};

/** SOURCE: rn — InitializingInput=1, InitializingOutput=3 */
function mapNodeStatusToUi(status?: number): CanvasNodeData['nodeStatus'] {
  if (status === 1) return 'input';
  if (status === 3) return 'output';
  return undefined;
}

function mapNodeStatusToApi(status?: CanvasNodeData['nodeStatus']) {
  if (status === 'input') return 1;
  if (status === 'output') return 3;
  return undefined;
}

function cloneElement(el: TemplateApiElement): TemplateApiElement {
  return structuredClone(el);
}

function genSettingsFromTmpParams(tmp?: Record<string, unknown>): NodeGenerateSettings | undefined {
  if (!tmp) return undefined;
  const params = Object.fromEntries(
    Object.entries(tmp).filter(
      ([k, v]) => !['prompt', 'model', 'count'].includes(k) && (typeof v === 'string' || typeof v === 'number'),
    ),
  ) as Record<string, string | number>;
  return {
    model: typeof tmp.model === 'string' ? tmp.model : undefined,
    count: typeof tmp.count === 'number' ? tmp.count : undefined,
    params: Object.keys(params).length ? params : undefined,
  };
}

function applyMediaToElement(el: TemplateApiElement, d: CanvasNodeData, type: TemplateApiElement['type']) {
  if (d.imageUrl) {
    // 保留已有 detections（标记工具依赖 images[0].data），仅换 URL
    const prev = el.data?.images?.[0];
    const prevData = prev && typeof prev === 'object' ? (prev as { data?: unknown }).data : undefined;
    el.data = {
      ...(el.data ?? {}),
      images: [
        {
          url: d.imageUrl,
          ...(Array.isArray(prevData) ? { data: prevData } : {}),
        },
      ],
    };
  } else if (type === 'image' && el.data?.images) {
    const next = { ...el.data };
    delete next.images;
    el.data = Object.keys(next).length ? next : undefined;
  }

  if (d.videoUrl) {
    el.data = { ...(el.data ?? {}), videos: [{ url: d.videoUrl }] };
  } else if (type === 'video' && el.data?.videos) {
    const next = { ...(el.data ?? {}) };
    delete next.videos;
    el.data = Object.keys(next).length ? next : undefined;
  }

  if (d.prompt && type === 'text') {
    el.data = { ...(el.data ?? {}), contents: [{ text: d.prompt }] };
  } else if (type === 'text' && d.prompt === undefined && el.data?.contents) {
    const next = { ...(el.data ?? {}) };
    delete next.contents;
    el.data = Object.keys(next).length ? next : undefined;
  }

  if (type !== 'text' && (d.prompt || d.genSettings)) {
    el.tmpParams = {
      ...(typeof d.prompt === 'string' ? { prompt: d.prompt } : {}),
      ...(d.genSettings?.model ? { model: d.genSettings.model } : {}),
      ...(d.genSettings?.params ? { ...d.genSettings.params } : {}),
      ...(d.genSettings?.count != null ? { count: d.genSettings.count } : {}),
    };
  }
}

function patchMediaIfChanged(el: TemplateApiElement, d: CanvasNodeData, type: TemplateApiElement['type']) {
  const origImage = el.data?.images?.[0]?.url;
  const origVideo = el.data?.videos?.[0]?.url;
  const origText = el.data?.contents?.[0]?.text;
  const origPrompt = typeof el.tmpParams?.prompt === 'string' ? el.tmpParams.prompt : undefined;

  if (d.imageUrl !== origImage || d.videoUrl !== origVideo || d.prompt !== (type === 'text' ? origText : origPrompt)) {
    applyMediaToElement(el, d, type);
    return;
  }

  const gs = d.genSettings;
  if (gs && type !== 'text') {
    const modelChanged = gs.model && gs.model !== el.tmpParams?.model;
    const countChanged = gs.count != null && gs.count !== el.tmpParams?.count;
    if (modelChanged || countChanged) {
      applyMediaToElement(el, d, type);
    }
  }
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
  const genSettings = genSettingsFromTmpParams(tmp);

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
      nodeStatus: mapNodeStatusToUi(el.nodeStatus),
      status: typeof el.status === 'number' ? el.status : undefined,
      tasks: Array.isArray(el.tasks) ? el.tasks : undefined,
      width: el.width,
      height: el.height,
      originalWidth: el.originalWidth,
      originalHeight: el.originalHeight,
      apiElement: cloneElement(el),
    },
  };
}

/** React Flow 节点 → 原站 element（优先 merge node.data.apiElement 保留 tmpData/sources 等） */
export function nodeToApiElement(
  node: Node<CanvasNodeData>,
  targets?: string[] | null,
): TemplateApiElement {
  const d = node.data;
  const type = FLOW_TO_API_TYPE[d.type];

  if (d.apiElement) {
    const el = cloneElement(d.apiElement as TemplateApiElement);
    el.id = node.id;
    el.type = type;
    el.name = d.label;
    el.x = node.position.x;
    el.y = node.position.y;
    el.width = d.width ?? (typeof node.width === 'number' ? node.width : el.width);
    el.height = d.height ?? (typeof node.height === 'number' ? node.height : el.height);
    if (typeof d.originalWidth === 'number') el.originalWidth = d.originalWidth;
    if (typeof d.originalHeight === 'number') el.originalHeight = d.originalHeight;
    el.parentId = node.parentId ?? el.parentId ?? '0';
    el.nodeStatus = mapNodeStatusToApi(d.nodeStatus) ?? el.nodeStatus;
    el.zIndex = node.zIndex ?? el.zIndex;
    if (typeof d.status === 'number') el.status = d.status;
    if (Array.isArray(d.tasks)) el.tasks = d.tasks;
    if (targets !== undefined && targets !== null) el.targets = targets;
    patchMediaIfChanged(el, d, type);
    return el;
  }

  const el: TemplateApiElement = {
    id: node.id,
    type,
    name: d.label,
    x: node.position.x,
    y: node.position.y,
    width: d.width ?? (typeof node.width === 'number' ? node.width : undefined),
    height: d.height ?? (typeof node.height === 'number' ? node.height : undefined),
    originalWidth: d.originalWidth,
    originalHeight: d.originalHeight,
    parentId: node.parentId ?? '0',
    nodeStatus: mapNodeStatusToApi(d.nodeStatus),
    targets: targets ?? null,
  };

  applyMediaToElement(el, d, type);
  return el;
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

export function flowToElements(
  nodes: Node<CanvasNodeData>[],
  edges: Edge[],
): TemplateApiElement[] {
  const targetsBySource = new Map<string, string[]>();
  for (const edge of edges) {
    const list = targetsBySource.get(edge.source) ?? [];
    list.push(edge.target);
    targetsBySource.set(edge.source, list);
  }

  return nodes.map((node) =>
    nodeToApiElement(node, targetsBySource.get(node.id) ?? null),
  );
}

/** 往返校验用：比较 round-trip 后与原 element 的关键字段 */
export function assertElementRoundTrip(
  original: TemplateApiElement,
  roundTripped: TemplateApiElement,
): string[] {
  const issues: string[] = [];
  const keys: Array<keyof TemplateApiElement> = [
    'id',
    'type',
    'parentId',
    'name',
    'x',
    'y',
    'width',
    'height',
    'nodeStatus',
    'targets',
    'sources',
    'tmpData',
    'rotation',
    'scaleX',
    'scaleY',
  ];

  for (const key of keys) {
    const a = original[key];
    const b = roundTripped[key];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      issues.push(`${String(key)}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
    }
  }

  if (JSON.stringify(original.tmpParams) !== JSON.stringify(roundTripped.tmpParams)) {
    issues.push('tmpParams mismatch');
  }
  if (JSON.stringify(original.data) !== JSON.stringify(roundTripped.data)) {
    issues.push('data mismatch');
  }

  return issues;
}
