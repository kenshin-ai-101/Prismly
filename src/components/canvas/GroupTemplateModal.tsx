/**
 * [INPUT]: 依赖 antd Modal/Form/Input、TemplateGroupRoles
 * [OUTPUT]: 对外提供 GroupTemplateModal（分组 save/apply 表单）
 * [POS]: 对齐原站分组模板创建/更新弹窗（name/remark/cover/tags + inputIds/outputIds）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect } from 'react';
import { Form, Input, Modal, Select } from 'antd';

export interface GroupTemplateFormValues {
  name: string;
  remark: string;
  tmplId?: string;
}

interface GroupTemplateModalProps {
  open: boolean;
  mode: 'save' | 'apply';
  loading?: boolean;
  defaultName?: string;
  defaultTmplId?: string;
  userTemplates?: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSubmit: (values: GroupTemplateFormValues) => Promise<void>;
}

export function GroupTemplateModal({
  open,
  mode,
  loading,
  defaultName,
  defaultTmplId,
  userTemplates = [],
  onClose,
  onSubmit,
}: GroupTemplateModalProps) {
  const [form] = Form.useForm<GroupTemplateFormValues>();

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      name: defaultName ?? '',
      remark: '',
      tmplId: defaultTmplId ?? '',
    });
  }, [defaultName, defaultTmplId, form, open]);

  const handleOk = async () => {
    const values = await form.validateFields();
    await onSubmit(values);
  };

  return (
    <Modal
      open={open}
      title={mode === 'save' ? '保存为模板' : '更新模板'}
      okText={mode === 'save' ? '创建' : '更新'}
      confirmLoading={loading}
      onCancel={onClose}
      onOk={() => void handleOk()}
      destroyOnHidden
      width={480}
    >
      <Form form={form} layout="vertical" className="pt-2">
        {mode === 'apply' && (
          <Form.Item
            label="选择模板"
            name="tmplId"
            rules={[{ required: true, message: '请选择要更新的模板' }]}
          >
            {userTemplates.length > 0 ? (
              <Select
                placeholder="选择已有模板"
                options={userTemplates.map((t) => ({ value: t.id, label: t.name }))}
                showSearch
                optionFilterProp="label"
              />
            ) : (
              <Input placeholder="tmpl-...（暂无模板时可手动输入 ID）" />
            )}
          </Form.Item>
        )}
        {mode === 'save' && (
          <Form.Item
            label="模板名称"
            name="name"
            rules={[{ required: true, message: '请输入模板名称' }]}
          >
            <Input maxLength={50} showCount placeholder="工作流模板名称" />
          </Form.Item>
        )}
        <Form.Item label="描述" name="remark">
          <Input.TextArea rows={3} maxLength={200} showCount placeholder="模板用途说明（可选）" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
