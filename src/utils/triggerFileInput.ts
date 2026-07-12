/** 在用户手势链内唤起文件选择器（兼容 Popover 内 programmatic click 失效） */
export function triggerFileInput(input: HTMLInputElement | null | undefined) {
  if (!input) return;
  if (typeof input.showPicker === 'function') {
    try {
      input.showPicker();
      return;
    } catch {
      // Safari / 非安全上下文回退 click
    }
  }
  input.click();
}
