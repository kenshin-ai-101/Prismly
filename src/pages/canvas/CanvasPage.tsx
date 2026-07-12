/**
 * [INPUT]: 依赖 @xyflow/react、canvas 子组件、mockApi、useCanvasStore
 * [OUTPUT]: 对外提供 CanvasPage 默认导出；openAPlus 时打开套图生成弹窗
 * [POS]: pages/canvas 核心编辑器；nodes/edges 以 Zustand 为单一数据源，ReactFlow 受控渲染
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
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
import type { CanvasNodeData, CanvasTool } from '@/types';
import { useIsMobile } from '@/hooks/useIsMobile';
import { CanvasHeader } from '@/components/canvas/CanvasHeader';
import { CanvasLeftToolbar, useAddCanvasNode } from '@/components/canvas/CanvasLeftToolbar';
import { useCanvasUpload, CANVAS_MIXED_UPLOAD_INPUT_ID, CANVAS_IMAGE_UPLOAD_INPUT_ID, CANVAS_VIDEO_UPLOAD_INPUT_ID } from '@/hooks/useCanvasUpload';
import { useImageTaskModal } from '@/hooks/useImageTaskModal';
import { useCanvasCapabilities } from '@/hooks/useCanvasCapabilities';
import { CanvasUploadContext } from '@/contexts/CanvasUploadContext';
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
import { useCanvasNodeContextMenu } from '@/hooks/useCanvasNodeContextMenu';
import { useCanvasSync } from '@/hooks/useCanvasSync';
import { APlusModal } from '@/components/canvas/APlusModal';
import { edgeTypes } from '@/components/canvas/CustomEdge';
import { nodeTypes } from '@/components/canvas/FlowNodes';
import type { APlusFormState } from '@/types/aplus';

/** ReactFlow 未就绪时的落点兜底（视口中心附近） */
function fallbackFlowPosition(client: { x: number; y: number }) {
  return {
    x: client.x * 2.5 - 400,
    y: client.y * 2.5 - 300,
  };
}

function CanvasEditor({
  canvasId,
  agentFullscreen,
  onToggleAgentFullscreen,
  initialPrompt,
  aplusOpen,
  setAplusOpen,
  ecommerceSeed,
}: {
  canvasId: string;
  agentFullscreen: boolean;
  onToggleAgentFullscreen: () => void;
  initialPrompt?: string;
  aplusOpen: boolean;
  setAplusOpen: (v: boolean) => void;
  ecommerceSeed?: string;
}) {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const updateNodes = useCanvasStore((s) => s.updateNodes);
  const updateEdges = useCanvasStore((s) => s.updateEdges);

  const flowRef = useRef<ReactFlowInstance<Node<CanvasNodeData>, Edge> | null>(null);
  const screenToFlowPositionRef = useRef(fallbackFlowPosition);

  const setNodes = useCallback<Dispatch<SetStateAction<Node<CanvasNodeData>[]>>>(
    (updater) => updateNodes(updater),
    [updateNodes],
  );

  const screenToFlowPosition = useCallback(
    (pos: { x: number; y: number }) => screenToFlowPositionRef.current(pos),
    [],
  );

  const [selectedTool, setSelectedTool] = useState<CanvasTool>('select');
  // SOURCE: [Ms,Vf]=useState(!1) — 小地图默认关闭
  const [showMinimap, setShowMinimap] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);

  const refreshUser = useUserStore((s) => s.refreshUser);
  const defaultFolderId = useUserStore((s) => s.user?.defaultFolderId);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const { syncBridge } = useCanvasSync({ canvasId, enabled: true });

  const addNode = useAddCanvasNode(setNodes, screenToFlowPosition);
  const upload = useCanvasUpload({
    canvasId,
    setNodes,
    screenToFlowPosition,
    pasteEnabled: !agentFullscreen,
    folderId: defaultFolderId,
    sync: syncBridge,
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

  const { actions: baseActions, submitTaskModal } = useCanvasCapabilities({
    openTaskModal,
    openImageCrop,
    swapImage: upload.openImageUpload,
  });

  const [mediaPreview, setMediaPreview] = useState<CanvasMediaPreviewPayload | null>(null);
  const openMediaPreview = useCallback((payload: CanvasMediaPreviewPayload) => {
    setMediaPreview(payload);
  }, []);
  const closeMediaPreview = useCallback(() => setMediaPreview(null), []);

  const actions = useMemo(
    () => ({ ...baseActions, openMediaPreview }),
    [baseActions, openMediaPreview],
  );

  const nodeContextMenu = useCanvasNodeContextMenu({
    setNodes,
    downloadNode: actions.downloadNode,
    defaultFolderId,
  });

  const handleTaskSubmit = useCallback(
    async (payload: ImageToolSubmitPayload) => {
      try {
        const res = await submitTaskModal(taskModal.nodeId, taskModal.imageUrl, payload);
        if (res.success) {
          message.success(res.message);
          return true;
        }
        message.error('任务提交失败');
        return false;
      } catch {
        message.error('任务提交失败');
        return false;
      }
    },
    [submitTaskModal, taskModal.imageUrl, taskModal.nodeId],
  );

  const panOnDrag = selectedTool === 'hand';
  const nodesDraggable = selectedTool === 'select';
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

  const handleFlowInit = useCallback((instance: ReactFlowInstance<Node<CanvasNodeData>, Edge>) => {
    flowRef.current = instance;
    screenToFlowPositionRef.current = instance.screenToFlowPosition.bind(instance);
  }, []);

  const handleAPlusGenerate = useCallback(async (_form: APlusFormState) => {
    message.success('套图生成任务已提交（演示）');
    return true;
  }, []);

  return (
    <CanvasUploadContext.Provider
      value={{
        openImageUpload: upload.openImageUpload,
        openVideoUpload: upload.openVideoUpload,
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
            onConnect={onConnect}
            onNodeContextMenu={nodeContextMenu.onNodeContextMenu}
            onPaneClick={nodeContextMenu.onPaneClick}
            onDragOver={upload.onDragOver}
            onDrop={upload.onDrop}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultViewport={{ x: 0, y: 0, zoom: 0.4 }}
            snapToGrid={snapToGrid}
            snapGrid={[20, 20]}
            panOnDrag={panOnDrag}
            selectionOnDrag={!panOnDrag}
            nodesDraggable={nodesDraggable}
            nodesConnectable={nodesDraggable}
            elementsSelectable={nodesDraggable}
            zoomOnScroll
            zoomOnPinch
            minZoom={0.02}
            maxZoom={1}
            proOptions={{ hideAttribution: true }}
            defaultEdgeOptions={{ type: 'customEdge', animated: true }}
            className={selectedTool === 'annotation' ? 'annotation-mode' : undefined}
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
                pannable
                zoomable
                nodeColor={() => '#d0d0d0'}
                maskColor="#FEFEFEC0"
              />
            )}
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
              upload={{
                openMixedUpload: upload.openMixedUpload,
                applyLibraryAsset: upload.applyLibraryAsset,
                mixedUploadInputId: CANVAS_MIXED_UPLOAD_INPUT_ID,
              }}
            />
          </div>
        </div>

        <CanvasNodeContextMenu
          state={nodeContextMenu.menuState}
          onClose={nodeContextMenu.closeMenu}
          {...nodeContextMenu.menuProps}
        />
      </div>

      {/* 隐藏 file input 放在始终挂载层，避免 canvas-content is-hidden 影响 */}
      <input
        id={CANVAS_MIXED_UPLOAD_INPUT_ID}
        ref={upload.mixedInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={upload.handleMixedChange}
        className="canvas-hidden-file-input"
        aria-hidden
      />
      <input
        id={CANVAS_IMAGE_UPLOAD_INPUT_ID}
        ref={upload.imageInputRef}
        type="file"
        accept="image/*"
        onChange={upload.handleImageChange}
        className="canvas-hidden-file-input"
        aria-hidden
      />
      <input
        id={CANVAS_VIDEO_UPLOAD_INPUT_ID}
        ref={upload.videoInputRef}
        type="file"
        accept="video/*"
        onChange={upload.handleVideoChange}
        className="canvas-hidden-file-input"
        aria-hidden
      />

      <AgentChatDrawer
        fullscreen={agentFullscreen}
        defaultOpen={false}
        initialPrompt={initialPrompt}
        onUploadedToCanvas={upload.addUploadedMediaToCanvas}
      />

      <CanvasMediaPreviewOverlay preview={mediaPreview} onClose={closeMediaPreview} />

      <APlusModal open={aplusOpen} onClose={() => setAplusOpen(false)} onGenerate={handleAPlusGenerate} />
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
    </div>
      </CanvasNodeActionsContext.Provider>
    </CanvasUploadContext.Provider>
  );
}

export default function CanvasPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [loading, setLoading] = useState(true);
  const [aplusOpen, setAplusOpen] = useState(false);
  const [agentFullscreen, setAgentFullscreen] = useState(
    () => searchParams.get('openCanvas') === 'false',
  );

  const openEcommerce = searchParams.get('openEcommerce');
  const seed = searchParams.get('seed');
  const initialPrompt = (location.state as { initialPrompt?: string } | null)?.initialPrompt;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const init = async () => {
      const p = await mockApi.getProject(id);
      if (!p && !cancelled) message.warning('项目不存在，使用演示画布');

      const tmplId = searchParams.get('templateId');
      if (tmplId && openEcommerce !== 'true') {
        useCanvasStore.getState().resetCanvas();
        try {
          await mockApi.importTemplate(id, tmplId);
          useCanvasStore.getState().markProjectLoaded(id);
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

      if (!cancelled) setLoading(false);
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
      aplusOpen={aplusOpen}
      setAplusOpen={setAplusOpen}
      ecommerceSeed={ecommerceSeed}
    />
  );
}
