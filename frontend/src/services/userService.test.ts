import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

import { apiClient } from './apiClient';
import { userService } from './userService';

describe('userService.uploadAvatar', () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it('envía multipart/form-data con el archivo y devuelve la URL versionada', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { isSuccess: true, data: '/User/avatar/7?v=123' },
    });

    const file = new File(['fake'], 'foto.png', { type: 'image/png' });
    const url = await userService.uploadAvatar(file);

    expect(url).toBe('/User/avatar/7?v=123');
    const [path, body] = vi.mocked(apiClient.post).mock.calls[0];
    expect(path).toBe('/User/avatar');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(file);
  });

  it('rechaza respuestas fallidas del backend', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { isSuccess: false, message: 'El archivo excede el tamaño máximo de 2 MB' },
    });

    const file = new File(['fake'], 'foto.png', { type: 'image/png' });
    await expect(userService.uploadAvatar(file)).rejects.toThrow(
      'El archivo excede el tamaño máximo de 2 MB'
    );
  });
});

describe('userService.getAvatarBlob', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it('descarga el avatar como blob autenticado', async () => {
    const blob = new Blob(['img'], { type: 'image/png' });
    vi.mocked(apiClient.get).mockResolvedValue({ data: blob });

    const result = await userService.getAvatarBlob('/User/avatar/7?v=123');

    expect(result).toBe(blob);
    expect(apiClient.get).toHaveBeenCalledWith('/User/avatar/7?v=123', {
      responseType: 'blob',
    });
  });
});
