/** 在用户手势链内唤起文件选择器（file input 仅用 click，勿用 showPicker——Popover/React 下会吞手势） */
export function triggerFileInput(
  input: HTMLInputElement | null | undefined,
  inputId?: string,
) {
  const el =
    input ??
    (inputId ? (document.getElementById(inputId) as HTMLInputElement | null) : null);
  if (!el) return;
  el.click();
}
