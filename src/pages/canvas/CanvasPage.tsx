/**
 * [INPUT]: 依赖 @xyflow/react、canvas 子组件、useCanvasStore、useAnnotationCreate、useCanvasToolShortcuts、useCanvasCreateGroup、ConnectDropAddNodeMenu
 * [OUTPUT]: 对外提供 CanvasPage 默认导出；openAPlus 时打开套图生成弹窗；装配选择/标记/分组工具态；onBeforeDelete 即时 batch 删；连线落空弹 ky 菜单
 * [POS]: pages/canvas 核心编辑器；选择 Ox+Ene；分组 lx/Kne（⌘G 成组）；删除 iL/oL/Gu；连线 qM→ky
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
  SelectionMode,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type EdgeChange,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Spin, message } from 'antd';
import { mockApi } from '@/services/mockApi';
import { useCanvasStore } from '@/store/canvasStore';
import { useUserStore } from '@/store/userStore';
import type { CanvasNodeData, CanvasTool, LibraryAsset } from '@/types';
import { useIsMobile } from '@/hooks/useIsMobile';
import { CanvasHeader } from '@/components/canvas/CanvasHeader';
import { CanvasLeftToolbar, useAddCanvasNode } from '@/components/canvas/CanvasLeftToolbar';
import {
  ConnectDropAddNodeMenu,
  type AddNodeKind,
  type ConnectDropMenuState,
} from '@/components/canvas/ConnectDropAddNodeMenu';
import { useCanvasUpload, CANVAS_MIXED_UPLOAD_INPUT_ID, CANVAS_IMAGE_UPLOAD_INPUT_ID, CANVAS_VIDEO_UPLOAD_INPUT_ID } from '@/hooks/useCanvasUpload';
import { useCanvasBoundFolder } from '@/hooks/useCanvasBoundFolder';
import { useImageTaskModal } from '@/hooks/useImageTaskModal';
import { useCanvasCapabilities } from '@/hooks/useCanvasCapabilities';
import { CanvasUploadContext } from '@/contexts/CanvasUploadContext';
import { CanvasGenerateContext } from '@/contexts/CanvasGenerateContext';
import { useCanvasElementTasks } from '@/hooks/useCanvasElementTasks';
import { useCanvasGroupTemplate } from '@/hooks/useCanvasGroupTemplate';
import { useCanvasCreateGroup } from '@/hooks/useCanvasCreateGroup';
import { useCanvasUngroup } from '@/hooks/useCanvasUngroup';
import { useCanvasDeleteElements } from '@/hooks/useCanvasDeleteElements';
import { useGroupExecution } from '@/hooks/useGroupExecution';
import { useGroupDownload } from '@/hooks/useGroupDownload';
import { useGroupRecolor } from '@/hooks/useGroupRecolor';
import { useNodeGenerateFailed } from '@/hooks/useNodeGenerateFailed';
import { CanvasGroupToolbar } from '@/components/canvas/CanvasGroupToolbar';
import { GroupTemplateModal } from '@/components/canvas/GroupTemplateModal';
import { GroupRecolorModal } from '@/components/canvas/GroupRecolorModal';
import { CanvasNodeActionsContext, type CanvasMediaPreviewPayload } from '@/contexts/CanvasNodeActionsContext';
import { CanvasMediaPreviewOverlay } from '@/components/canvas/CanvasMediaPreviewOverlay';
import { ImageTaskModal } from '@/components/canvas/ImageTaskModal';
import { ImageCropModal, type CropModalState } from '@/components/canvas/ImageCropModal';
import { ECOMMERCE_SEED_TO_TOOL } from '@/constants/canvasTools';
import type { ImageToolSubmitPayload, ModalImageToolKey } from '@/types/canvasTools';
import { CanvasBottomControls } from '@/components/canvas/CanvasBottomControls';
import { CanvasNodeContextMenu } from '@/components/canvas/CanvasNodeContextMenu';
import { AddToLibraryModal } from '@/components/canvas/AddToLibraryModal';
import { AgentChatDrawer } from '@/components/canvas/AgentChatDrawer';
import { AnnotationOverlay } from '@/components/canvas/AnnotationOverlay';
import { useCanvasAgentSession } from '@/hooks/useCanvasAgentSession';
import { useAgentGenerate } from '@/hooks/useAgentGenerate';
import { useAnnotationCreate } from '@/hooks/useAnnotationCreate';
import { useCanvasNodeContextMenu } from '@/hooks/useCanvasNodeContextMenu';
import { useCanvasSync } from '@/hooks/useCanvasSync';
import { useCanvasToolShortcuts } from '@/hooks/useCanvasToolShortcuts';
import { useCanvasUndoRedo } from '@/hooks/useCanvasUndoRedo';
import { useTemplateImportViewport } from '@/hooks/useTemplateImportViewport';
import { APlusModal } from '@/components/canvas/APlusModal';
import { edgeTypes } from '@/components/canvas/CustomEdge';
import { nodeTypes } from '@/components/canvas/FlowNodes';
import { CanvasAnnotationProvider } from '@/contexts/CanvasAnnotationContext';
import { useAPlusGenerate } from '@/hooks/useAPlusGenerate';
import { useCanvasApplyTemplate } from '@/hooks/useCanvasApplyTemplate';
import { NODE_SIZE } from '@/store/canvasStore';

/** ReactFlow 未就绪时的落点兜底（视口中心附近） */
function fallbackFlowPosition(client: { x: number; y: number }) {
  return {
    x: client.x * 2.5 - 400,
    y: client.y * 2.5 - 300,
  };
}

/** SOURCE: Pte + Na/HP — 小地图节点色 */
const MINIMAP_NODE_COLORS: Record<string, string> = {
  imageNode: '#5599FF',
  videoNode: '#FFC455',
  textNode: '#0ACF55',
};
const MINIMAP_NODE_FALLBACK = '#7A7A7A';
function minimapNodeColor(node: { type?: string }) {
  return MINIMAP_NODE_COLORS[node.type ?? ''] ?? MINIMAP_NODE_FALLBACK;
}

function CanvasEditor({
  canvasId,
  agentFullscreen,
  onToggleAgentFullscreen,
  initialPrompt,
  initialImageUrls,
  aplusOpen,
  setAplusOpen,
  ecommerceSeed,
  focusImportedTemplate,
  onImportedTemplateFocused,
}: {
  canvasId: string;
  agentFullscreen: boolean;
  onToggleAgentFullscreen: () => void;
  initialPrompt?: string;
  initialImageUrls?: string[];
  aplusOpen: boolean;
  setAplusOpen: (v: boolean) => void;
  ecommerceSeed?: string;
  focusImportedTemplate?: boolean;
  onImportedTemplateFocused?: () => void;
}) {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const selectedSessionId = useCanvasStore((s) => s.selectedSessionId);
  const updateNodes = useCanvasStore((s) => s.updateNodes);
  const updateEdges = useCanvasStore((s) => s.updateEdges);

  const flowRef = useRef<ReactFlowInstance<Node<CanvasNodeData>, Edge> | null>(null);
  const screenToFlowPositionRef = useRef(fallbackFlowPosition);
  const flowToScreenPositionRef = useRef(fallbackFlowPosition);
  const [flowReady, setFlowReady] = useState(false);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

  const setNodes = useCallback<Dispatch<SetStateAction<Node<CanvasNodeData>[]>>>(
    (updater) => updateNodes(updater),
    [updateNodes],
  );

  const screenToFlowPosition = useCallback(
    (pos: { x: number; y: number }) => screenToFlowPositionRef.current(pos),
    [],
  );

  const flowToScreenPosition = useCallback(
    (pos: { x: number; y: number }) => flowToScreenPositionRef.current(pos),
    [],
  );

  const [selectedTool, setSelectedTool] = useState<CanvasTool>('select');
  // SOURCE: [Ms,Vf]=useState(!1) — 小地图默认关闭；[Vu,Bf]=useState(!1) — 网格吸附默认关
  const [showMinimap, setShowMinimap] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);

  const [mediaPreview, setMediaPreview] = useState<CanvasMediaPreviewPayload | null>(null);
  /** SOURCE: q/M/de — 连线松手落空「添加节点」菜单（ky） */
  const [connectDropMenu, setConnectDropMenu] = useState<ConnectDropMenuState | null>(null);

  // SOURCE: Ene — V/H/M + Space 临时平移 + ⌘ 临时标注（预览层关闭，对齐 Ou 禁 pan）
  const { isSpacePressed, isModifierKeyPressed } = useCanvasToolShortcuts({
    enabled: !agentFullscreen && !mediaPreview,
    onSelectTool: () => setSelectedTool('select'),
    onHandTool: () => setSelectedTool('hand'),
    onAnnotationTool: () => setSelectedTool('annotation'),
  });

  const refreshUser = useUserStore((s) => s.refreshUser);
  const defaultFolderId = useUserStore((s) => s.user?.defaultFolderId);
  const { canvasFolderId, loading: canvasFolderLoading } = useCanvasBoundFolder(canvasId);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const { syncBridge, flushNow } = useCanvasSync({ canvasId, enabled: true });

  const { onBeforeDelete, deleteNodes } = useCanvasDeleteElements({
    canvasId,
    sync: syncBridge,
  });

  const undoRedo = useCanvasUndoRedo({
    canvasId,
    syncBridge,
    setNodes: (updater) => updateNodes(updater),
    setEdges: (updater) => updateEdges(updater),
    getNodes: () => useCanvasStore.getState().nodes,
    getEdges: () => useCanvasStore.getState().edges,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        void undoRedo.undo();
      } else if (key === 'z' && event.shiftKey) {
        event.preventDefault();
        void undoRedo.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoRedo.redo, undoRedo.undo]);

  const { runGenerate, runImageToolTask } = useCanvasElementTasks({
    canvasId,
    setNodes,
    sync: syncBridge,
  });

  const agentSession = useCanvasAgentSession(canvasId);
  const { executeToolCalls, regenerateFromRecord } = useAgentGenerate({
    canvasId,
    sessionId: selectedSessionId,
    setNodes,
    sync: syncBridge,
    onRecordsAppended: agentSession.refreshCurrentRecords,
    getSessionId: agentSession.ensureActiveSession,
  });

  const groupTemplate = useCanvasGroupTemplate({
    canvasId,
    nodes,
    edges,
    selectedNodeIds,
    flowToScreenPosition,
    flushNow,
  });

  const groupRecolor = useGroupRecolor({
    canvasId,
    nodes,
    selectedNodeIds,
    setNodes,
    sync: syncBridge,
  });

  const clearSelection = useCallback(() => setSelectedNodeIds([]), []);

  const { createGroup } = useCanvasCreateGroup({
    canvasId,
    nodes,
    setNodes,
    sync: syncBridge,
    clearSelection,
  });

  const { ungroup } = useCanvasUngroup({
    canvasId,
    nodes,
    selectedNodeIds,
    setNodes,
    sync: syncBridge,
    clearSelection,
  });

  /** SOURCE: Kne.handleCreateGroup — 过滤 groupNode 后清选再成组 */
  const handleCreateGroup = useCallback(async () => {
    const ids = selectedNodeIds.filter((id) => {
      const node = nodes.find((n) => n.id === id);
      return Boolean(node && node.type !== 'groupNode');
    });
    clearSelection();
    await createGroup(ids);
  }, [clearSelection, createGroup, nodes, selectedNodeIds]);

  const { groupRunBusy, runGroupChain } = useGroupExecution({
    selectedNodeIds,
    runGenerate,
  });

  const { downloadGroup, downloadBusy } = useGroupDownload({
    nodes,
    selectedNodeIds,
  });

  useEffect(() => {
    if (!groupTemplate.toolbarVisible) return;
    groupTemplate.updateToolbarPosition();
  }, [groupTemplate.toolbarVisible, groupTemplate.updateToolbarPosition, nodes, selectedNodeIds]);

  const onFlowMove = useCallback(() => {
    if (!groupTemplate.toolbarVisible) return;
    groupTemplate.updateToolbarPosition();
  }, [groupTemplate.toolbarVisible, groupTemplate.updateToolbarPosition]);

  // SOURCE: Jo key:g ctrl — ⌘/Ctrl+G 创建分组；⌘/Ctrl+Shift+G 解散
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (agentFullscreen) return;
      const el = document.activeElement;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.getAttribute('contenteditable') === 'true')
      ) {
        return;
      }
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== 'g') return;
      event.preventDefault();
      if (event.shiftKey) {
        void ungroup();
      } else {
        void handleCreateGroup();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [agentFullscreen, handleCreateGroup, ungroup]);

  useTemplateImportViewport({
    enabled: !!focusImportedTemplate,
    nodes,
    flowInstance: flowReady ? flowRef.current : null,
    onComplete: onImportedTemplateFocused,
  });

  const addNode = useAddCanvasNode(setNodes, screenToFlowPosition);
  /** 上传落入画布绑定文件夹，供历史记录面板列出（SOURCE: Pi folderId=t） */
  const upload = useCanvasUpload({
    canvasId,
    setNodes,
    screenToFlowPosition,
    pasteEnabled: !agentFullscreen,
    folderId: canvasFolderId,
    sync: syncBridge,
  });

  const applyHistoryAsset = upload.applyLibraryAsset;
  const handleApplyHistoryAsset = useCallback(
    async (asset: LibraryAsset) => {
      if (!canvasFolderId && canvasFolderLoading) {
        message.warning('画布素材文件夹加载中，请稍候');
        return;
      }
      if (!canvasFolderId) {
        message.warning('未获取到画布素材文件夹，请刷新重试');
        return;
      }
      applyHistoryAsset(asset);
    },
    [applyHistoryAsset, canvasFolderId, canvasFolderLoading],
  );

  const { applyingId: applyingTemplateId, applyTemplate } = useCanvasApplyTemplate({
    canvasId,
    setNodes,
    setEdges: updateEdges,
    sync: syncBridge,
    getFlowInstance: () => flowRef.current,
  });
  const { taskModal, openTaskModal, closeTaskModal, setActiveTool } = useImageTaskModal();
  const [cropModal, setCropModal] = useState<CropModalState>({
    open: false,
    nodeId: '',
    imageUrl: '',
    nodeLabel: '',
  });

  const openImageCrop = useCallback((nodeId: string, imageUrl: string, nodeLabel: string) => {
    setCropModal({ open: true, nodeId, imageUrl, nodeLabel });
  }, []);

  const closeCropModal = useCallback(() => {
    setCropModal({ open: false, nodeId: '', imageUrl: '', nodeLabel: '' });
  }, []);

  const { actions: baseActions, runModalToolTask } = useCanvasCapabilities({
    openTaskModal,
    openImageCrop,
    swapImage: upload.openImageUpload,
    runImageToolTask,
  });

  const {
    dismissGenerateFailed,
    retryGenerateFailed,
    isRetryingGenerateFailed,
  } = useNodeGenerateFailed({
    canvasId,
    setNodes,
    sync: syncBridge,
  });

  const openMediaPreview = useCallback((payload: CanvasMediaPreviewPayload) => {
    setMediaPreview(payload);
  }, []);
  const closeMediaPreview = useCallback(() => setMediaPreview(null), []);

  const actions = useMemo(
    () => ({
      ...baseActions,
      openMediaPreview,
      dismissGenerateFailed,
      retryGenerateFailed,
      isRetryingGenerateFailed,
    }),
    [
      baseActions,
      dismissGenerateFailed,
      isRetryingGenerateFailed,
      openMediaPreview,
      retryGenerateFailed,
    ],
  );

  const nodeContextMenu = useCanvasNodeContextMenu({
    setNodes,
    downloadNode: actions.downloadNode,
    defaultFolderId,
    deleteNodes,
  });

  const handleTaskSubmit = useCallback(
    async (payload: ImageToolSubmitPayload) => {
      try {
        return await runModalToolTask(taskModal.nodeId, taskModal.imageUrl, payload);
      } catch {
        message.error('任务提交失败');
        return false;
      }
    },
    [runModalToolTask, taskModal.imageUrl, taskModal.nodeId],
  );

  // SOURCE: Ox — panOnDrag:!Ou&&(mL||A==="hand"); selection/nodes 与 pan 互斥
  const panOnDrag = !mediaPreview && (isSpacePressed || selectedTool === 'hand');
  const nodesDraggable = !panOnDrag && selectedTool === 'select';
  const { handleAnnotationCreate } = useAnnotationCreate(screenToFlowPosition);
  const ecommerceOpenedRef = useRef(false);

  useEffect(() => {
    if (!ecommerceSeed || agentFullscreen || ecommerceOpenedRef.current) return;
    const tool = ECOMMERCE_SEED_TO_TOOL[ecommerceSeed] as ModalImageToolKey | undefined;
    if (!tool) return;
    const imageNode = nodes.find(
      (n) => n.type === 'imageNode' && (n.data as CanvasNodeData).imageUrl,
    );
    ecommerceOpenedRef.current = true;
    if (!imageNode) {
      upload.openMixedUpload();
      return;
    }
    const d = imageNode.data as CanvasNodeData;
    openTaskModal(imageNode.id, d.imageUrl!, d.label, tool);
  }, [agentFullscreen, ecommerceSeed, nodes, openTaskModal, upload.openMixedUpload]);

  const onNodesChange = useCallback(
    (changes: NodeChange<Node<CanvasNodeData>>[]) => {
      updateNodes((nds) => applyNodeChanges(changes, nds));
    },
    [updateNodes],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      updateEdges((eds) => applyEdgeChanges(changes, eds));
    },
    [updateEdges],
  );

  const onConnect = useCallback(
    (connection: Connection) =>
      updateEdges((eds) =>
        addEdge({ ...connection, type: 'customEdge', animated: true }, eds),
      ),
    [updateEdges],
  );

  /** SOURCE: WM — 视频输出仅可连至视频节点 */
  const isValidConnection = useCallback((connection: Connection | Edge) => {
    const sourceId = connection.source;
    const targetId = connection.target;
    if (!sourceId || !targetId) return true;
    const storeNodes = useCanvasStore.getState().nodes;
    const source = storeNodes.find((n) => n.id === sourceId);
    const target = storeNodes.find((n) => n.id === targetId);
    return !(source?.type === 'videoNode' && target && target.type !== 'videoNode');
  }, []);

  const closeConnectDropMenu = useCallback(() => {
    setConnectDropMenu(null);
  }, []);

  /**
   * SOURCE: qM — 非法视频连线 toast；落空（fromNode 且无 toNode）弹出 ky 菜单。
   * 选类型后：output 拖出 → 锚点→新节点；input 拖出 → 新节点→锚点。
   */
  const onConnectEnd = useCallback(
    (
      event: MouseEvent | TouchEvent,
      state: {
        isValid: boolean | null;
        fromNode: Node | null;
        toNode: Node | null;
        fromHandle: { type?: string | null } | null;
      },
    ) => {
      if (
        !state.isValid &&
        state.fromNode?.type === 'videoNode' &&
        state.toNode &&
        state.toNode.type !== 'videoNode'
      ) {
        message.warning('视频节点输出仅可连接至视频节点');
      }
      if (!state.isValid && state.fromNode && !state.toNode) {
        const clientX =
          'clientX' in event
            ? event.clientX
            : event.changedTouches?.[0]?.clientX ?? 0;
        const clientY =
          'clientY' in event
            ? event.clientY
            : event.changedTouches?.[0]?.clientY ?? 0;
        const handleType =
          state.fromHandle?.type === 'target' ? 'target' : 'source';
        setConnectDropMenu({
          x: clientX,
          y: clientY,
          fromNodeId: state.fromNode.id,
          fromNodeType: state.fromNode.type,
          fromHandleType: handleType,
        });
      }
    },
    [],
  );

  const handleConnectDropAddNode = useCallback(
    (kind: AddNodeKind, screenPos: { x: number; y: number }) => {
      const fromId = connectDropMenu?.fromNodeId;
      const fromType = connectDropMenu?.fromNodeType;
      const handleType = connectDropMenu?.fromHandleType ?? 'source';
      if (!fromId) return;

      // 视频输出仅可连视频：仅 output 拖出且锚点为视频时约束新节点类型
      if (handleType === 'source' && fromType === 'videoNode' && kind !== 'video') {
        message.warning('视频节点输出仅可连接至视频节点');
        return;
      }

      const position = screenToFlowPosition(screenPos);
      const size = NODE_SIZE[kind];
      const labels: Record<AddNodeKind, string> = {
        image: '图片',
        video: '视频',
        text: '文本',
      };
      const type = `${kind}Node` as keyof typeof nodeTypes;
      const newId = `${type}-${Date.now()}`;
      const newNode: Node<CanvasNodeData> = {
        id: newId,
        type,
        position,
        data: {
          type: kind,
          label: labels[kind],
          prompt: '',
          width: size.width,
          height: size.height,
        },
      };
      // input 手柄：新节点 → 锚点；output 手柄：锚点 → 新节点
      const edgeSource = handleType === 'target' ? newId : fromId;
      const edgeTarget = handleType === 'target' ? fromId : newId;
      setNodes((nds) => [...nds, newNode]);
      updateEdges((eds) =>
        addEdge(
          {
            source: edgeSource,
            target: edgeTarget,
            sourceHandle: 'output',
            targetHandle: 'input',
            type: 'customEdge',
            animated: true,
          },
          eds,
        ),
      );
      setConnectDropMenu(null);
    },
    [connectDropMenu, screenToFlowPosition, setNodes, updateEdges],
  );

  const handleFlowInit = useCallback((instance: ReactFlowInstance<Node<CanvasNodeData>, Edge>) => {
    flowRef.current = instance;
    screenToFlowPositionRef.current = instance.screenToFlowPosition.bind(instance);
    flowToScreenPositionRef.current = instance.flowToScreenPosition.bind(instance);
    setFlowReady(true);
  }, []);

  const onSelectionChange = useCallback(
    ({ nodes: selectedNodes }: { nodes: Node<CanvasNodeData>[] }) => {
      setSelectedNodeIds(selectedNodes.map((n) => n.id));
    },
    [],
  );

  const handleAPlusGenerate = useAPlusGenerate({
    canvasId,
    setNodes,
    setEdges: updateEdges,
    sync: syncBridge,
    getFlowInstance: () => flowRef.current,
  });

  return (
    <CanvasGenerateContext.Provider value={{ runGenerate }}>
    <CanvasUploadContext.Provider
      value={{
        openImageUpload: upload.openImageUpload,
        openVideoUpload: upload.openVideoUpload,
        acceptImageFile: upload.acceptImageFile,
        acceptVideoFile: upload.acceptVideoFile,
      }}
    >
      <CanvasAnnotationProvider
        value={{
          selectedTool,
          isModifierKeyPressed,
          onCoordinateClick: handleAnnotationCreate,
        }}
      >
      <CanvasNodeActionsContext.Provider value={actions}>
      <div className={`app${mediaPreview ? ' is-media-preview-active' : ''}`} role="application" aria-label="图片画布编辑器">
      <CanvasHeader
        canvasId={canvasId}
        agentFullscreen={agentFullscreen}
        onToggleAgentFullscreen={onToggleAgentFullscreen}
      />

      <div className="canvas-container">
        <div className={`canvas-flow-layer ${agentFullscreen ? 'is-hidden' : ''}`}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onInit={handleFlowInit}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onSelectionChange={onSelectionChange}
            onMove={onFlowMove}
            onConnect={onConnect}
            onConnectEnd={onConnectEnd}
            isValidConnection={isValidConnection}
            onNodeContextMenu={nodeContextMenu.onNodeContextMenu}
            onPaneClick={() => {
              nodeContextMenu.onPaneClick();
              closeConnectDropMenu();
            }}
            onBeforeDelete={onBeforeDelete}
            onDragOver={upload.onDragOver}
            onDrop={upload.onDrop}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultViewport={{ x: 0, y: 0, zoom: 0.4 }}
            snapToGrid={snapToGrid}
            snapGrid={[20, 20]}
            panOnDrag={panOnDrag}
            selectionOnDrag={!panOnDrag && selectedTool === 'select'}
            selectionMode={SelectionMode.Partial}
            nodesDraggable={nodesDraggable}
            nodesConnectable={!panOnDrag}
            elementsSelectable={!panOnDrag && selectedTool === 'select'}
            panOnScroll={!mediaPreview}
            panActivationKeyCode={null}
            deleteKeyCode={['Backspace', 'Delete']}
            zoomOnScroll
            zoomOnPinch
            minZoom={0.02}
            maxZoom={1}
            proOptions={{ hideAttribution: true }}
            defaultEdgeOptions={{ type: 'customEdge', animated: true }}
            className={
              panOnDrag
                ? 'pan-mode'
                : selectedTool === 'annotation' || isModifierKeyPressed
                  ? 'annotation-mode'
                  : selectedTool === 'select'
                    ? 'select-mode'
                    : undefined
            }
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={40}
              size={2}
              color="#999999"
              style={{ backgroundColor: '#F1F2F4' }}
            />
            {showMinimap && (
              <MiniMap
                className="canvas-minimap-panel"
                position="bottom-right"
                pannable
                // SOURCE: Ox zL — Pte 分色；无 zoomable；bottom:40 right:4
                nodeColor={minimapNodeColor}
                maskColor="#FEFEFEC0"
                style={{ bottom: 40, right: 4 }}
              />
            )}
            <AnnotationOverlay />
          </ReactFlow>
        </div>

        <div className={`canvas-content ${agentFullscreen ? 'is-hidden' : ''}`}>
          <div className="canvas-stage">
            <CanvasBottomControls
              showMinimap={showMinimap}
              onMinimapToggle={() => setShowMinimap((v) => !v)}
              snapToGrid={snapToGrid}
              onSnapToggle={() => setSnapToGrid((v) => !v)}
            />
            <CanvasLeftToolbar
              selectedTool={selectedTool}
              onToolChange={setSelectedTool}
              onAddNode={addNode}
              onAPlusClick={() => setAplusOpen(true)}
              canvasId={canvasId}
              canvasFolderId={canvasFolderId}
              canvasFolderLoading={canvasFolderLoading}
              onApplyHistoryAsset={handleApplyHistoryAsset}
              applyingTemplateId={applyingTemplateId}
              onApplyTemplate={applyTemplate}
              upload={{
                openMixedUpload: upload.openMixedUpload,
                applyLibraryAsset: upload.applyLibraryAsset,
              }}
            />
          </div>
        </div>

        <CanvasNodeContextMenu
          state={nodeContextMenu.menuState}
          onClose={nodeContextMenu.closeMenu}
          {...nodeContextMenu.menuProps}
        />
        <ConnectDropAddNodeMenu
          state={connectDropMenu}
          onClose={closeConnectDropMenu}
          onAddNode={handleConnectDropAddNode}
        />
      </div>

      {/* 隐藏 file input 放在始终挂载层，避免 canvas-content is-hidden 影响 */}
      <input
        id={CANVAS_MIXED_UPLOAD_INPUT_ID}
        ref={upload.mixedInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="canvas-hidden-file-input"
        aria-hidden
        tabIndex={-1}
      />
      <input
        id={CANVAS_IMAGE_UPLOAD_INPUT_ID}
        ref={upload.imageInputRef}
        type="file"
        accept="image/*"
        className="canvas-hidden-file-input"
        aria-hidden
        tabIndex={-1}
      />
      <input
        id={CANVAS_VIDEO_UPLOAD_INPUT_ID}
        ref={upload.videoInputRef}
        type="file"
        accept="video/*"
        className="canvas-hidden-file-input"
        aria-hidden
        tabIndex={-1}
      />

      <AgentChatDrawer
        canvasId={canvasId}
        agentSession={agentSession}
        onExecuteToolCalls={executeToolCalls}
        onRegenerateRecord={regenerateFromRecord}
        fullscreen={agentFullscreen}
        defaultOpen={false}
        initialPrompt={initialPrompt}
        initialImageUrls={initialImageUrls}
        onUploadedToCanvas={upload.addUploadedMediaToCanvas}
      />

      <CanvasMediaPreviewOverlay preview={mediaPreview} onClose={closeMediaPreview} />

      <APlusModal
        open={aplusOpen}
        onClose={() => setAplusOpen(false)}
        onGenerate={handleAPlusGenerate}
        canvasFolderId={canvasFolderId}
        canvasFolderLoading={canvasFolderLoading}
      />
      <ImageTaskModal
        state={taskModal}
        onClose={closeTaskModal}
        onActiveToolChange={setActiveTool}
        onSubmit={handleTaskSubmit}
      />
      <ImageCropModal state={cropModal} onClose={closeCropModal} setNodes={setNodes} />
      <AddToLibraryModal
        open={!!nodeContextMenu.libraryTarget}
        target={nodeContextMenu.libraryTarget}
        defaultFolderId={defaultFolderId}
        onClose={nodeContextMenu.closeLibraryModal}
      />
      <CanvasGroupToolbar
        visible={groupTemplate.toolbarVisible && !agentFullscreen}
        canCreateGroup={groupTemplate.canCreateGroup}
        isGroupSelected={groupTemplate.isGroupSelected}
        position={groupTemplate.toolbarPos}
        busy={groupTemplate.busy || groupRecolor.busy}
        groupRunBusy={groupRunBusy}
        downloadBusy={downloadBusy}
        onCreateGroup={() => void handleCreateGroup()}
        onRunGroup={() => void runGroupChain()}
        onUngroup={() => void ungroup()}
        onBatchRecolor={groupRecolor.openModal}
        onCreateTemplate={groupTemplate.openSaveModal}
        onDownload={() => void downloadGroup()}
      />
      <GroupTemplateModal
        open={groupTemplate.modalMode !== null}
        mode={groupTemplate.modalMode ?? 'save'}
        loading={groupTemplate.busy}
        defaultName={groupTemplate.defaultTemplateName}
        groupNodes={groupTemplate.groupNodes}
        groupEdges={groupTemplate.groupEdges}
        canvasFolderId={canvasFolderId}
        canvasFolderLoading={canvasFolderLoading}
        onClose={groupTemplate.closeModal}
        onSubmit={groupTemplate.submitModal}
        onModeChange={groupTemplate.setModalTabMode}
      />
      <GroupRecolorModal
        open={groupRecolor.modalOpen}
        groupLabel={groupRecolor.groupLabel}
        loading={groupRecolor.busy}
        onClose={groupRecolor.closeModal}
        onSubmit={groupRecolor.submitRecolor}
      />
    </div>
      </CanvasNodeActionsContext.Provider>
      </CanvasAnnotationProvider>
    </CanvasUploadContext.Provider>
    </CanvasGenerateContext.Provider>
  );
}

export default function CanvasPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [loading, setLoading] = useState(true);
  const [focusImportedTemplate, setFocusImportedTemplate] = useState(false);
  const [aplusOpen, setAplusOpen] = useState(false);
  const [agentFullscreen, setAgentFullscreen] = useState(
    () => searchParams.get('openCanvas') === 'false',
  );

  const openEcommerce = searchParams.get('openEcommerce');
  const seed = searchParams.get('seed');
  const routeState = location.state as {
    initialPrompt?: string;
    initialImageUrls?: string[];
  } | null;
  const initialPrompt = routeState?.initialPrompt;
  const initialImageUrls = routeState?.initialImageUrls;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const init = async () => {
      const p = await mockApi.getProject(id);
      if (!p && !cancelled) message.warning('项目不存在，使用演示画布');

      const tmplId = searchParams.get('templateId');
      let importedTemplate = false;
      if (tmplId && openEcommerce !== 'true') {
        useCanvasStore.getState().resetCanvas();
        try {
          await mockApi.importTemplate(id, tmplId);
          importedTemplate = true;
          if (!cancelled) {
            message.success('模板已克隆');
            const next = new URLSearchParams(searchParams);
            next.delete('templateId');
            const qs = next.toString();
            navigate({ pathname: location.pathname, search: qs ? `?${qs}` : '' }, { replace: true });
          }
        } catch {
          if (!cancelled) message.error('克隆失败');
        }
      }

      if (!cancelled) {
        setFocusImportedTemplate(importedTemplate);
        setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [id, openEcommerce, searchParams, navigate, location.pathname]);

  useEffect(() => {
    if (openEcommerce && seed) {
      setAgentFullscreen(false);
    }
  }, [openEcommerce, seed]);

  const ecommerceSeed = openEcommerce === 'true' ? seed ?? undefined : undefined;

  useEffect(() => {
    if (searchParams.get('openAPlus') !== 'true') return;
    const next = new URLSearchParams(searchParams);
    next.delete('openAPlus');
    const qs = next.toString();
    navigate({ pathname: location.pathname, search: qs ? `?${qs}` : '' }, { replace: true });
    setAgentFullscreen(false);
    setAplusOpen(true);
  }, [searchParams, navigate, location.pathname]);

  useEffect(() => {
    if (isMobile && !searchParams.get('openCanvas')) setAgentFullscreen(true);
  }, [isMobile, searchParams]);

  if (loading) {
    return (
      <div className="app flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <CanvasEditor
      canvasId={id ?? ''}
      agentFullscreen={agentFullscreen}
      onToggleAgentFullscreen={() => setAgentFullscreen((v) => !v)}
      initialPrompt={initialPrompt}
      initialImageUrls={initialImageUrls}
      aplusOpen={aplusOpen}
      setAplusOpen={setAplusOpen}
      ecommerceSeed={ecommerceSeed}
      focusImportedTemplate={focusImportedTemplate}
      onImportedTemplateFocused={() => setFocusImportedTemplate(false)}
    />
  );
}
