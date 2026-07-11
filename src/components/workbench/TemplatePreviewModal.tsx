/**
 * [INPUT]: 依赖 antd Modal、@xyflow/react、mockApi、elementsToFlow、nodeTypes
 * [OUTPUT]: 对外提供 TemplatePreviewModal（SOURCE: Ote 模板只读预览）
 * [POS]: 灵感广场「查看」打开的 1400px 工作流预览，含应用模板入口
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useState } from 'react';
import { Button, Modal, Spin } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { mockApi } from '@/services/mockApi';
import { elementsToFlow } from '@/utils/templateFlow';
import type { TemplatePublicDetail } from '@/utils/templateFlow';
import { edgeTypes } from '@/components/canvas/CustomEdge';
import { nodeTypes } from '@/components/canvas/FlowNodes';

interface TemplatePreviewModalProps {
  open: boolean;
  tmplId: string | null;
  applyLoading?: boolean;
  onClose: () => void;
  onApply?: () => void;
}

function PreviewCanvas({ detail, loading }: { detail: TemplatePublicDetail | null; loading: boolean }) {
  const flow = detail ? elementsToFlow(detail.elements) : { nodes: [], edges: [] };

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
      <ReactFlow
        nodes={flow.nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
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
        <Background variant={BackgroundVariant.Dots} gap={40} size={2} color="#999" />
      </ReactFlow>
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
      width={1400}
      footer={null}
      centered
      destroyOnHidden
      closeIcon={null}
      className="template-preview-modal"
      styles={{
        container: {
          padding: 0,
          overflow: 'hidden',
          borderRadius: 24,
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
