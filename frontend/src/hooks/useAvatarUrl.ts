/**
 * useAvatarUrl
 * Obtiene la foto de perfil del usuario autenticado como object URL.
 *
 * El endpoint del avatar exige el token, así que no puede usarse directamente
 * en un <img src>: se descarga con axios y se expone un blob local. Cuando el
 * store cambia `userIconUrl` (por ejemplo al subir una foto nueva) el efecto se
 * vuelve a ejecutar y la imagen se refresca sin recargar la página.
 */

'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { userService } from '@/services/userService';

interface LoadedAvatar {
  /** URL del store para la que se descargó este blob */
  source: string;
  objectUrl: string;
}

export const useAvatarUrl = (): string | null => {
  const userIconUrl = useAuthStore((state) => state.user?.userIconUrl ?? null);
  const [avatar, setAvatar] = useState<LoadedAvatar | null>(null);

  useEffect(() => {
    if (!userIconUrl) return;

    let cancelled = false;
    let created: string | null = null;

    userService
      .getAvatarBlob(userIconUrl)
      .then((blob) => {
        created = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(created);
          return;
        }
        setAvatar({ source: userIconUrl, objectUrl: created });
      })
      .catch(() => {
        // Sin foto disponible: los componentes muestran las iniciales.
      });

    return () => {
      cancelled = true;
      if (created) {
        URL.revokeObjectURL(created);
      }
    };
  }, [userIconUrl]);

  // Nunca devolver el blob de una URL anterior (evita ver la foto vieja
  // mientras llega la nueva).
  return avatar && avatar.source === userIconUrl ? avatar.objectUrl : null;
};
