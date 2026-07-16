/**
 * [INPUT]: 依赖 antd Modal、@xyflow/react、mockApi、elementsToFlow、nodeTypes/edgeTypes
 * [OUTPUT]: 对外提供 TemplatePreviewModal（SOURCE: Ote 模板只读预览）
 * [POS]: 灵感广场「查看」打开的只读工作流预览；视口按窗口尺寸 fitView 适配（对齐 Ox minZoom/maxZoom）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useMemo, useState } from 'react';
import { Button, Modal, Spin } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { mockApi } from '@/services/mockApi';
import { elementsToFlow } from '@/utils/templateFlow';
import type { TemplatePublicDetail } from '@/utils/templateFlow';
import { edgeTypes } from '@/components/canvas/CustomEdge';
import { nodeTypes } from '@/components/canvas/FlowNodes';

/** SOURCE: ao — 与画布 Ox 一致，保证大工作流能缩进弹窗视口 */
const PREVIEW_ZOOM = { min: 0.02, max: 1 } as const;
const PREVIEW_FIT = { padding: 0.15, maxZoom: PREVIEW_ZOOM.max } as const;

interface TemplatePreviewModalProps {
  open: boolean;
  tmplId: string | null;
  applyLoading?: boolean;
  onClose: () => void;
  onApply?: () => void;
}

/** 等 DOM/layout 两帧后再 fitView，避免 Modal 动画或节点未测量导致错位 */
function afterLayout(task: () => void) {
  requestAnimationFrame(() => {
    requestAnimationFrame(task);
  });
}

function PreviewViewportAdapter({ nodeCount }: { nodeCount: number }) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    if (nodeCount <= 0) return;

    let cancelled = false;
    afterLayout(() => {
      if (cancelled) return;
      void fitView({ ...PREVIEW_FIT, duration: 200 });
    });

    const onResize = () => {
      void fitView({ ...PREVIEW_FIT, duration: 0 });
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  }, [fitView, nodeCount]);

  return null;
}

function PreviewCanvas({ detail, loading }: { detail: TemplatePublicDetail | null; loading: boolean }) {
  const flow = useMemo(
    () => (detail ? elementsToFlow(detail.elements) : { nodes: [], edges: [] }),
    [detail],
  );

  if (loading) {
    return (
      <div className="template-preview-modal__loading">
        <Spin />
      </div>
    );
  }

  if (!flow.nodes.length) {
    return <div className="template-preview-modal__empty">暂无工作流预览数据</div>;
  }

  return (
    <div className="template-preview-modal__canvas">
      <div className="template-preview-modal__legend">
        <span className="template-preview-modal__legend-item">
          <span className="template-preview-modal__dot template-preview-modal__dot--input" />
          橙色节点需要替换为你的内容
        </span>
        <span className="template-preview-modal__legend-item">
          <span className="template-preview-modal__dot template-preview-modal__dot--output" />
          绿色节点是最终结果
        </span>
      </div>
      <div className="template-preview-modal__flow">
        <ReactFlow
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={PREVIEW_FIT}
          minZoom={PREVIEW_ZOOM.min}
          maxZoom={PREVIEW_ZOOM.max}
          panOnDrag
          panOnScroll
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          zoomOnScroll
          zoomOnPinch
          zoomOnDoubleClick={false}
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{ type: 'customEdge', animated: true }}
        >
          <PreviewViewportAdapter nodeCount={flow.nodes.length} />
          <Background
            variant={BackgroundVariant.Dots}
            gap={40}
            size={2}
            color="#999"
            style={{ backgroundColor: '#F1F2F4' }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}

export function TemplatePreviewModal({
  open,
  tmplId,
  applyLoading,
  onClose,
  onApply,
}: TemplatePreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<TemplatePublicDetail | null>(null);

  useEffect(() => {
    if (!open || !tmplId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void mockApi.getTemplatePublicDetail(tmplId).then((res) => {
      if (cancelled) return;
      setDetail(res);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, tmplId]);

  const title = (
    <div className="template-preview-modal__header">
      <Button
        type="text"
        size="small"
        className="template-preview-modal__back"
        onClick={onClose}
        icon={<ArrowLeftOutlined />}
      >
        <span className="template-preview-modal__back-text">
          <span className="template-preview-modal__title">
            {detail?.info?.name ?? '模板预览'}
          </span>
          {detail?.info?.description && (
            <span className="template-preview-modal__desc">{detail.info.description}</span>
          )}
        </span>
      </Button>
      {onApply && (
        <div className="template-preview-modal__header-actions">
          <span className="template-preview-modal__hint hidden sm:block">
            只读模式，如需创建请点击
          </span>
          <Button
            type="primary"
            size="small"
            loading={applyLoading}
            onClick={onApply}
            className="template-preview-modal__apply-btn"
          >
            应用模板 →
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={title}
      width="min(1400px, calc(100vw - 32px))"
      footer={null}
      centered
      destroyOnHidden
      closeIcon={null}
      className="template-preview-modal"
      classNames={{ wrapper: 'template-preview-modal-wrap' }}
      styles={{
        container: {
          padding: 0,
          overflow: 'hidden',
          borderRadius: 24,
          maxHeight: 'calc(100dvh - 24px)',
        },
      }}
    >
      {tmplId && (
        <ReactFlowProvider>
          <PreviewCanvas detail={detail} loading={loading} />
        </ReactFlowProvider>
      )}
    </Modal>
  );
}
