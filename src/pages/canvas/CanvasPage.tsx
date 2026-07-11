/**
 * [INPUT]: 依赖 @xyflow/react、canvas 子组件、mockApi、useCanvasStore
 * [OUTPUT]: 对外提供 CanvasPage 默认导出；openAPlus 时打开套图生成弹窗
 * [POS]: pages/canvas 核心编辑器，复刻原站 Ise 层叠布局（flow 底层 + stage 浮层）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Spin, message } from 'antd';
import { mockApi } from '@/services/mockApi';
import { useCanvasStore } from '@/store/canvasStore';
import type { CanvasNodeData, CanvasTool } from '@/types';
import { useIsMobile } from '@/hooks/useIsMobile';
import { CanvasHeader } from '@/components/canvas/CanvasHeader';
import { CanvasLeftToolbar, useAddCanvasNode } from '@/components/canvas/CanvasLeftToolbar';
import { useCanvasUpload } from '@/hooks/useCanvasUpload';
import { CanvasBottomControls } from '@/components/canvas/CanvasBottomControls';
import { CanvasSelectionBar } from '@/components/canvas/CanvasSelectionBar';
import { AgentChatDrawer } from '@/components/canvas/AgentChatDrawer';
import { APlusModal } from '@/components/canvas/APlusModal';
import { edgeTypes } from '@/components/canvas/CustomEdge';
import { nodeTypes } from '@/components/canvas/FlowNodes';
import type { APlusFormState } from '@/types/aplus';

function CanvasEditor({
  canvasId,
  agentFullscreen,
  onToggleAgentFullscreen,
  initialPrompt,
  aplusOpen,
  setAplusOpen,
}: {
  canvasId: string;
  agentFullscreen: boolean;
  onToggleAgentFullscreen: () => void;
  initialPrompt?: string;
  aplusOpen: boolean;
  setAplusOpen: (v: boolean) => void;
}) {
  const storeNodes = useCanvasStore((s) => s.nodes);
  const storeEdges = useCanvasStore((s) => s.edges);
  const setStoreNodes = useCanvasStore((s) => s.setNodes);
  const setStoreEdges = useCanvasStore((s) => s.setEdges);

  const [nodes, , onNodesChange] = useNodesState(storeNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(storeEdges);
  const [selectedTool, setSelectedTool] = useState<CanvasTool>('select');
  // SOURCE: [Ms,Vf]=useState(!1) — 小地图默认关闭
  const [showMinimap, setShowMinimap] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);

  const addNode = useAddCanvasNode();
  const upload = useCanvasUpload();
  const panOnDrag = selectedTool === 'hand';
  const nodesDraggable = selectedTool === 'select';
  const selectedCount = nodes.filter((n) => n.selected).length;

  useEffect(() => {
    setStoreNodes(nodes as Node<CanvasNodeData>[]);
  }, [nodes, setStoreNodes]);

  useEffect(() => {
    setStoreEdges(edges);
  }, [edges, setStoreEdges]);

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((eds) => addEdge({ ...connection, type: 'customEdge', animated: true }, eds)),
    [setEdges],
  );

  const handleAPlusGenerate = useCallback(async (_form: APlusFormState) => {
    message.success('套图生成任务已提交（演示）');
    return true;
  }, []);

  return (
    <div className="app" role="application" aria-label="图片画布编辑器">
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
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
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
              }}
            />
            <input
              ref={upload.mixedInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={upload.handleMixedChange}
              className="canvas-hidden-file-input"
              aria-hidden
            />
            <input
              ref={upload.imageInputRef}
              type="file"
              accept="image/*"
              onChange={upload.handleImageChange}
              className="canvas-hidden-file-input"
              aria-hidden
            />
            <input
              ref={upload.videoInputRef}
              type="file"
              accept="video/*"
              onChange={upload.handleVideoChange}
              className="canvas-hidden-file-input"
              aria-hidden
            />
          </div>
        </div>

        <CanvasSelectionBar selectedCount={selectedCount} />
      </div>

      <AgentChatDrawer fullscreen={agentFullscreen} initialPrompt={initialPrompt} />

      <APlusModal open={aplusOpen} onClose={() => setAplusOpen(false)} onGenerate={handleAPlusGenerate} />
    </div>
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
    () => searchParams.get('openCanvas') !== 'true',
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
    if (openEcommerce && seed) message.info(`已打开电商工具：${seed}`);
  }, [openEcommerce, seed]);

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
    />
  );
}
