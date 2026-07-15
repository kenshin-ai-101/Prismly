/**
 * [INPUT]: 依赖 antd、@xyflow/react、canvasApi、MultiSourceImageUpload、mediaUrl
 * [OUTPUT]: 对外提供 GroupTemplateModal、GroupTemplateFormValues（SOURCE: Die）
 * [POS]: 创建/更新模板全页弹窗（Die）：预览节点 markRole 为源，左侧「标记模版节点」派生联动；已标记显示「取消标记」
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps,
  type OnNodesChange,
  applyNodeChanges,
} from '@xyflow/react';
import { App, Button, Empty, Input, Modal, Select, Spin, Tabs } from 'antd';
import { FileImageOutlined } from '@ant-design/icons';
import type { CanvasNodeData, TemplateTag } from '@/types';
import { canvasApi } from '@/services/canvasApi';
import { MultiSourceImageUpload } from '@/components/canvas/MultiSourceImageUpload';
import { IconToolbarTemplates } from '@/components/canvas/CanvasToolbarIcons';
import { resolveMediaUrl } from '@/utils/mediaUrl';

const DEFAULT_NAME = '未命名模板';

export interface GroupTemplateFormValues {
  name: string;
  remark: string;
  coverUrl: string;
  tags: string[];
  inputIds: string[];
  outputIds: string[];
  tmplId?: string;
}

interface PreviewMedia {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'video';
}

interface GroupTemplateModalProps {
  open: boolean;
  mode: 'save' | 'apply';
  loading?: boolean;
  defaultName?: string;
  groupNodes: Node<CanvasNodeData>[];
  groupEdges: Edge[];
  canvasFolderId?: string;
  canvasFolderLoading?: boolean;
  onClose: () => void;
  onSubmit: (values: GroupTemplateFormValues) => Promise<void>;
  onModeChange?: (mode: 'save' | 'apply') => void;
}

type MarkRole = 'input' | 'output' | undefined;

interface PreviewNodeData extends Record<string, unknown> {
  label: string;
  imageUrl?: string;
  videoUrl?: string;
  /** SOURCE: rn InitializingInput / InitializingOutput */
  markRole?: MarkRole;
  coverUrl?: string;
  onToggleInput?: (id: string) => void;
  onToggleOutput?: (id: string) => void;
  onSetCover?: (url: string) => void;
}

function PreviewMediaNode({ id, data, selected }: NodeProps) {
  const d = data as PreviewNodeData;
  const mediaUrl = d.imageUrl || d.videoUrl;
  const isVideo = !!d.videoUrl && !d.imageUrl;
  const marked = d.markRole === 'input' || d.markRole === 'output';

  return (
    <div className={`tpl-preview-node ${selected ? 'selected' : ''} ${d.markRole ?? ''}`}>
      <Handle type="target" position={Position.Left} className="base-node-handle" />
      <Handle type="source" position={Position.Right} className="base-node-handle" />

      {d.markRole === 'input' ? <div className="base-node-status-tag input">必填</div> : null}
      {d.markRole === 'output' ? <div className="base-node-status-tag output">结果</div> : null}

      {selected ? (
        <div className="template-mark-toolbar nodrag nopan">
          {/* SOURCE: Die — 已标记只显示「取消标记」；未标记双按钮 */}
          {marked ? (
            <Button
              type="text"
              className="template-mark-btn cancel"
              onClick={(e) => {
                e.stopPropagation();
                if (d.markRole === 'input') d.onToggleInput?.(id);
                else d.onToggleOutput?.(id);
              }}
            >
              取消标记
            </Button>
          ) : (
            <>
              <Button
                type="text"
                className="template-mark-btn input"
                onClick={(e) => {
                  e.stopPropagation();
                  d.onToggleInput?.(id);
                }}
              >
                设为必填输入
              </Button>
              <Button
                type="text"
                className="template-mark-btn output"
                onClick={(e) => {
                  e.stopPropagation();
                  d.onToggleOutput?.(id);
                }}
              >
                设为结果输出
              </Button>
            </>
          )}
        </div>
      ) : null}

      <div className="tpl-preview-media">
        {mediaUrl ? (
          isVideo ? (
            <video src={resolveMediaUrl(mediaUrl)} className="tpl-preview-media-inner" muted playsInline />
          ) : (
            <img
              src={resolveMediaUrl(mediaUrl)}
              alt=""
              className="tpl-preview-media-inner"
              draggable={false}
            />
          )
        ) : (
          <div className="tpl-preview-empty">
            <FileImageOutlined />
            <span>生成未完成</span>
          </div>
        )}
      </div>

      {selected && mediaUrl ? (
        <button
          type="button"
          className="tpl-preview-cover-btn nodrag nopan"
          onClick={(e) => {
            e.stopPropagation();
            d.onSetCover?.(mediaUrl);
          }}
        >
          {d.coverUrl === mediaUrl ? '已设为封面' : '设为封面'}
        </button>
      ) : null}
    </div>
  );
}

const previewNodeTypes = { previewMedia: PreviewMediaNode };

function buildSeedNodes(
  groupNodes: Node<CanvasNodeData>[],
  coverUrl: string,
  handlers: {
    onToggleInput: (id: string) => void;
    onToggleOutput: (id: string) => void;
    onSetCover: (url: string) => void;
  },
): Node[] {
  return groupNodes
    .filter((n) => n.type !== 'groupNode')
    .map((n) => ({
      id: n.id,
      type: 'previewMedia',
      position: n.position,
      selected: false,
      parentId: undefined,
      extent: undefined,
      width: n.width ?? n.data.width ?? 200,
      height: n.height ?? n.data.height ?? 200,
      data: {
        label: n.data.label ?? '',
        imageUrl: n.data.imageUrl,
        videoUrl: n.data.videoUrl,
        markRole: undefined as MarkRole,
        coverUrl,
        ...handlers,
      } satisfies PreviewNodeData,
    }));
}

function readMarkIds(nodes: Node[]) {
  const inputIds: string[] = [];
  const outputIds: string[] = [];
  for (const n of nodes) {
    const role = (n.data as PreviewNodeData | undefined)?.markRole;
    if (role === 'input') inputIds.push(n.id);
    else if (role === 'output') outputIds.push(n.id);
  }
  return { inputIds, outputIds };
}

export function GroupTemplateModal({
  open,
  mode,
  loading,
  defaultName,
  groupNodes,
  groupEdges,
  canvasFolderId,
  canvasFolderLoading,
  onClose,
  onSubmit,
  onModeChange,
}: GroupTemplateModalProps) {
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState<'create' | 'update'>('create');
  const [name, setName] = useState(DEFAULT_NAME);
  const [remark, setRemark] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [tagOptions, setTagOptions] = useState<TemplateTag[]>([]);
  const [flowNodes, setFlowNodes] = useState<Node[]>([]);
  const [selectedTmplId, setSelectedTmplId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyItems, setHistoryItems] = useState<
    Array<{ id: string; name: string; coverUrls?: string[] }>
  >([]);

  const [nameError, setNameError] = useState(false);
  const [coverError, setCoverError] = useState(false);
  const [remarkError, setRemarkError] = useState(false);
  const [markError, setMarkError] = useState(false);

  // SOURCE: Die — inputIds/outputIds 从预览节点 markRole 派生，与工具栏同源
  const { inputIds, outputIds } = useMemo(() => readMarkIds(flowNodes), [flowNodes]);
  const markedOk = inputIds.length > 0 && outputIds.length > 0;

  const mediaItems = useMemo<PreviewMedia[]>(() => {
    return groupNodes
      .filter((n) => n.type === 'imageNode' || n.type === 'videoNode')
      .map((n) => {
        const url = n.data.imageUrl || n.data.videoUrl;
        if (!url) return null;
        return {
          id: n.id,
          name: (n.data.label ?? '').trim() || '未命名节点',
          url,
          type: n.data.imageUrl ? ('image' as const) : ('video' as const),
        };
      })
      .filter((x): x is PreviewMedia => !!x);
  }, [groupNodes]);

  const setCover = useCallback((url: string) => {
    setCoverUrl(url);
    if (url) setCoverError(false);
    setFlowNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...(n.data as PreviewNodeData), coverUrl: url },
      })),
    );
  }, []);

  /** SOURCE: Die O — 切换 Input；已是 Input 则取消；若当前 Output 则翻成 Input */
  const markAsInput = useCallback((id: string) => {
    setFlowNodes((nds) =>
      nds.map((n) => {
        if (n.id !== id) return n;
        const d = n.data as PreviewNodeData;
        const next: MarkRole = d.markRole === 'input' ? undefined : 'input';
        return { ...n, data: { ...d, markRole: next } };
      }),
    );
  }, []);

  /** SOURCE: Die D — 切换 Output；已是 Output 则取消 */
  const markAsOutput = useCallback((id: string) => {
    setFlowNodes((nds) =>
      nds.map((n) => {
        if (n.id !== id) return n;
        const d = n.data as PreviewNodeData;
        const next: MarkRole = d.markRole === 'output' ? undefined : 'output';
        return { ...n, data: { ...d, markRole: next } };
      }),
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    const tab = mode === 'apply' ? 'update' : 'create';
    setActiveTab(tab);
    setName(defaultName?.trim() || DEFAULT_NAME);
    setRemark('');
    setCoverUrl('');
    setTagIds([]);
    setSelectedTmplId(null);
    setNameError(false);
    setCoverError(false);
    setRemarkError(false);
    setMarkError(false);
    setFlowNodes(
      buildSeedNodes(groupNodes, '', {
        onToggleInput: markAsInput,
        onToggleOutput: markAsOutput,
        onSetCover: setCover,
      }),
    );

    void canvasApi.fetchUserTemplateTags().then(setTagOptions).catch(() => setTagOptions([]));
    // 仅在打开时播种；标记态由 flowNodes 本地维护
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (markedOk) setMarkError(false);
  }, [markedOk]);

  // cover / handlers 变更时写回节点 data，避免闭包陈旧
  useEffect(() => {
    if (!open) return;
    setFlowNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: {
          ...(n.data as PreviewNodeData),
          coverUrl,
          onToggleInput: markAsInput,
          onToggleOutput: markAsOutput,
          onSetCover: setCover,
        },
      })),
    );
  }, [coverUrl, markAsInput, markAsOutput, open, setCover]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await canvasApi.listUserTemplates(1, 100, '', { type: 0 });
      setHistoryItems(res.data.map((t) => ({ id: t.id, name: t.name, coverUrls: t.coverUrls })));
    } catch {
      setHistoryItems([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const handleTabChange = (key: string) => {
    const tab = key === 'update' ? 'update' : 'create';
    setActiveTab(tab);
    onModeChange?.(tab === 'update' ? 'apply' : 'save');
    if (tab === 'update') void loadHistory();
  };

  const onNodesChange: OnNodesChange = useCallback((changes) => {
    setFlowNodes((nds) => applyNodeChanges(changes, nds));
  }, []);

  const previewEdges = useMemo(() => {
    const ids = new Set(flowNodes.map((n) => n.id));
    return groupEdges.filter((e) => ids.has(e.source) && ids.has(e.target));
  }, [flowNodes, groupEdges]);

  const handleConfirm = async () => {
    const marks = readMarkIds(flowNodes);
    if (activeTab === 'create') {
      let bad = false;
      if (!name.trim()) {
        setNameError(true);
        bad = true;
      }
      if (!coverUrl.trim()) {
        setCoverError(true);
        bad = true;
      }
      if (!remark.trim()) {
        setRemarkError(true);
        bad = true;
      }
      if (!(marks.inputIds.length > 0 && marks.outputIds.length > 0)) {
        setMarkError(true);
        bad = true;
      }
      if (bad) return;

      await onSubmit({
        name: name.trim(),
        remark: remark.trim(),
        coverUrl: coverUrl.trim(),
        tags: tagIds,
        inputIds: marks.inputIds,
        outputIds: marks.outputIds,
      });
      return;
    }

    if (!selectedTmplId) {
      message.warning('请选择要更新的模板');
      return;
    }
    if (!(marks.inputIds.length > 0 && marks.outputIds.length > 0)) {
      setMarkError(true);
      return;
    }
    await onSubmit({
      name: defaultName ?? '',
      remark: remark.trim(),
      coverUrl: coverUrl.trim(),
      tags: tagIds,
      inputIds: marks.inputIds,
      outputIds: marks.outputIds,
      tmplId: selectedTmplId,
    });
  };

  const markStatus = (
    <div className={`recolor-field ${markError ? 'template-preview--error' : ''}`}>
      <label>
        标记模版节点 <span className="recolor-required">*</span>
      </label>
      <div className={`template-mark-status ${markedOk ? 'marked' : ''}`}>
        {markedOk
          ? `已标记（输入 ${inputIds.length}，输出 ${outputIds.length}）`
          : '请在右侧画布至少标记一个必填输入和一个结果输出'}
      </div>
    </div>
  );

  const createFields = (
    <div className="template-fields">
      <div className={`recolor-field ${coverError ? 'template-preview--error' : ''}`}>
        <label>
          封面 <span className="recolor-required">*</span>
        </label>
        <MultiSourceImageUpload
          className="template-cover-upload"
          maxCount={1}
          value={coverUrl ? [coverUrl] : []}
          onChange={(urls) => {
            setCover(urls[0] ?? '');
          }}
          uploadText="上传封面"
          assetType="all"
          sources={['custom', 'local', 'library']}
          customSource={{
            title: '模版节点选取',
            icon: <IconToolbarTemplates className="text-xl" />,
            items: mediaItems,
          }}
          folderId={canvasFolderId}
          canvasFolderLoading={canvasFolderLoading}
        />
      </div>

      <div className="recolor-field">
        <label>
          名称 <span className="recolor-required">*</span>
        </label>
        <Input
          value={name}
          status={nameError ? 'error' : undefined}
          placeholder="请输入模板名称"
          maxLength={50}
          onChange={(e) => {
            setName(e.target.value);
            if (e.target.value.trim()) setNameError(false);
          }}
        />
      </div>

      <div className="recolor-field">
        <label>标签</label>
        <Select
          mode="multiple"
          allowClear
          placeholder="选择标签（可选）"
          className="mt-1 w-full"
          options={tagOptions.map((t) => ({ label: t.name, value: t.id }))}
          value={tagIds}
          onChange={setTagIds}
          maxTagCount="responsive"
          maxCount={4}
          showSearch={false}
        />
      </div>

      <div className="recolor-field">
        <label>
          模板介绍 <span className="recolor-required">*</span>
        </label>
        <Input.TextArea
          placeholder="请介绍您的模板，比如使用场景、操作步骤以及独特价值"
          value={remark}
          status={remarkError ? 'error' : undefined}
          onChange={(e) => {
            setRemark(e.target.value);
            if (e.target.value.trim()) setRemarkError(false);
          }}
          rows={3}
          className="template-remark"
        />
      </div>

      {markStatus}
    </div>
  );

  const updateFields = (
    <div className="template-history-body">
      <Spin spinning={historyLoading}>
        {historyItems.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="暂无历史模板"
            className="template-history-empty"
          />
        ) : (
          <div className="template-history-grid">
            {historyItems.map((item) => {
              const cover = item.coverUrls?.[0];
              return (
                <div
                  key={item.id}
                  className={`template-history-item${selectedTmplId === item.id ? ' template-history-item--selected' : ''}`}
                  onClick={() => setSelectedTmplId(item.id)}
                >
                  <div className="template-history-img">
                    {cover ? (
                      <img
                        src={resolveMediaUrl(cover)}
                        alt={item.name}
                        className="template-history-img__inner"
                        loading="lazy"
                      />
                    ) : (
                      <FileImageOutlined className="size-13 text-[#787878]" />
                    )}
                  </div>
                  <span className="template-history-name">{item.name}</span>
                </div>
              );
            })}
          </div>
        )}
      </Spin>
      {markStatus}
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={() => {
        if (!loading) onClose();
      }}
      footer={null}
      centered
      destroyOnHidden
      width="auto"
      classNames={{ container: 'template-content' }}
      closable
    >
      <div className="template-layout">
        <div className="template-layout-left">
          <Tabs
            activeKey={activeTab}
            onChange={handleTabChange}
            className="recolor-tabs template"
            tabBarGutter={16}
            items={[
              { key: 'create', label: '创建新模板', children: createFields },
              { key: 'update', label: '更新历史模板', children: updateFields },
            ]}
          />
          <div className="recolor-footer">
            <Button
              type="primary"
              className="template-confirm-btn"
              loading={loading}
              disabled={activeTab === 'update' && !selectedTmplId}
              onClick={() => void handleConfirm()}
            >
              确认
            </Button>
          </div>
        </div>
        <div className="template-layout-right">
          <div className="template-flow-preview">
            <ReactFlowProvider>
              <ReactFlow
                nodes={flowNodes}
                edges={previewEdges}
                onNodesChange={onNodesChange}
                nodeTypes={previewNodeTypes}
                nodesDraggable={false}
                fitView
                panOnScroll
                proOptions={{ hideAttribution: true }}
                minZoom={0.2}
                maxZoom={1.5}
              >
                <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#d0d0d0" />
              </ReactFlow>
            </ReactFlowProvider>
          </div>
        </div>
      </div>
    </Modal>
  );
}
