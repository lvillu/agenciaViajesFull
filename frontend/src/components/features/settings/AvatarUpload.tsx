/**
 * AvatarUpload
 * Avatar clickeable con preview y subida de la foto de perfil.
 * El avatar vigente se descarga autenticado (blob) y se actualiza en caliente
 * cuando cambia el store, sin recargar la página.
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  CircularProgress,
  IconButton,
  Typography,
} from '@mui/material';
import { Button } from '@/components/ui/Button';
import { useAvatarUrl } from '@/hooks/useAvatarUrl';
import { userService } from '@/services/userService';

interface AvatarUploadProps {
  /** Nombre completo del usuario (iniciales de fallback) */
  userName: string;
  /** Callback tras subir: recibe la nueva URL relativa versionada */
  onUploadSuccess: (url: string) => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

export default function AvatarUpload({ userName, onUploadSuccess }: AvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const currentAvatarUrl = useAvatarUrl();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initials = userName.charAt(0).toUpperCase() || 'U';
  const shownUrl = previewUrl || currentAvatarUrl;

  // Libera el object URL del preview al cambiarlo o desmontar.
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const resetPreview = () => {
    setPreviewUrl(null);
    setSelectedFile(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Solo se permiten archivos JPG o PNG');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_SIZE) {
      setError('El archivo excede el tamaño máximo de 2 MB');
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);

    try {
      const url = await userService.uploadAvatar(selectedFile);
      onUploadSuccess(url);
      resetPreview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al subir la imagen');
    } finally {
      setUploading(false);
    }
  };

  const openFilePicker = () => {
    if (uploading) return;
    inputRef.current?.click();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png"
        style={{ display: 'none' }}
        onChange={handleFileSelect}
      />

      <Box sx={{ position: 'relative' }}>
        <IconButton onClick={openFilePicker} disabled={uploading} sx={{ p: 0 }} aria-label="Cambiar foto de perfil">
          <Avatar
            src={shownUrl || undefined}
            alt={userName}
            sx={{
              width: 120,
              height: 120,
              bgcolor: shownUrl ? 'transparent' : 'primary.light',
              color: 'primary.main',
              fontSize: '3rem',
              border: '2px solid',
              borderColor: 'divider',
            }}
          >
            {!shownUrl && initials}
          </Avatar>
        </IconButton>

        {!uploading && (
          <Box
            onClick={openFilePicker}
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              bgcolor: 'rgba(0,0,0,0.4)',
              opacity: 0,
              transition: 'opacity 0.2s',
              cursor: 'pointer',
              '&:hover': { opacity: 1 },
            }}
          >
            <Box
              component="span"
              className="material-symbols-outlined"
              sx={{ color: 'common.white', fontSize: '2rem', lineHeight: 1 }}
            >
              photo_camera
            </Box>
          </Box>
        )}

        {uploading && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              bgcolor: 'rgba(0,0,0,0.5)',
            }}
          >
            <CircularProgress size={36} sx={{ color: 'common.white' }} />
          </Box>
        )}
      </Box>

      {!previewUrl && !uploading && (
        <Typography
          variant="caption"
          color="textSecondary"
          sx={{ cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
          onClick={openFilePicker}
        >
          {currentAvatarUrl ? 'Cambiar foto' : 'Agregar foto'}
        </Typography>
      )}

      {previewUrl && !uploading && (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" color="primary" onClick={handleUpload} sx={{ height: 32, px: 2 }}>
            Guardar foto
          </Button>
          <Button variant="outlined" color="inherit" onClick={resetPreview} sx={{ height: 32, px: 2 }}>
            Cancelar
          </Button>
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ py: 0, px: 1.5 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
}
