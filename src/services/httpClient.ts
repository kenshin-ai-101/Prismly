/**
 * [INPUT]: 依赖 auth.getToken
 * [OUTPUT]: 对外提供 apiRequest、uploadFormToCos
 * [POS]: services 层 HTTP 基座，经 Vite proxy 转发 /api → 本地 server /api
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { getToken } from '@/services/auth';

const API_PREFIX = '/api';

export interface ApiEnvelope<T> {
  code: number;
  msg: string;
  data: T;
}

export class ApiError extends Error {
  code: number;
  data: unknown;

  constructor(message: string, code = -1, data: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.data = data;
  }
}

function buildHeaders(jsonBody?: Record<string, unknown> | object): HeadersInit {
  const headers: Record<string, string> = {
    lang: 'zh-CN',
  };
  if (jsonBody !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function apiRequest<T>(
  path: string,
  init: Omit<RequestInit, 'body'> & { jsonBody?: Record<string, unknown> | object } = {},
): Promise<ApiEnvelope<T>> {
  const { jsonBody, headers: extraHeaders, ...rest } = init;
  const res = await fetch(`${API_PREFIX}${path}`, {
    ...rest,
    headers: {
      ...buildHeaders(jsonBody),
      ...(extraHeaders ?? {}),
    },
    body: jsonBody === undefined ? undefined : JSON.stringify(jsonBody),
  });

  let json: ApiEnvelope<T>;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    if (res.status >= 500) {
      throw new ApiError('后端服务不可用，请确认已运行 npm run dev:server', res.status);
    }
    throw new ApiError(res.status === 401 ? '未登录或登录已过期' : '请求失败', res.status);
  }

  if (json.code !== 200) {
    throw new ApiError(json.msg || '请求失败', json.code, json.data);
  }

  if (json.data == null) {
    throw new ApiError(json.msg || '请求失败', json.code, json.data);
  }

  return json;
}

/** COS 直传：独立 axios 实例等价物，用 XHR 支持上传进度 */
export function uploadFormToCos(
  host: string,
  formData: FormData,
  options?: { signal?: AbortSignal; onProgress?: (percent: number) => void },
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', host);

    if (options?.signal) {
      if (options.signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      options.signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !options?.onProgress) return;
      options.onProgress(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      reject(new ApiError(`COS 上传失败（${xhr.status}）`, xhr.status));
    };

    xhr.onerror = () => reject(new ApiError('COS 上传网络错误'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));

    xhr.send(formData);
  });
}
