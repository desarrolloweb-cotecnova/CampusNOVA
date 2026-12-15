import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Profile } from '@/types/types';

/**
 * Pide el motivo antes de generar el acta de entrega de inventario. Es el único
 * dato del formato que cambia en cada entrega; la fecha y la dependencia salen
 * solas.
 */
export function ActaInventarioDialog({ perfil, onClose, onGenerar }: {
  /** Responsable del acta; null mantiene cerrado el diálogo. */
  perfil: Profile | null;
  onClose: () => void;
  onGenerar: (perfil: Profile, motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState('');

  // El motivo de un responsable no debe quedar escrito para el siguiente.
  useEffect(() => { setMotivo(''); }, [perfil?.id]);

  return (
    <Dialog open={!!perfil} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            if (!perfil || !motivo.trim()) return;
            onGenerar(perfil, motivo.trim());
            onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>Acta de entrega de inventario</DialogTitle>
            <DialogDescription>
              Colaborador que recibe: {perfil?.nombre || '(sin nombre)'}
              {perfil?.cargo ? ` — ${perfil.cargo}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="acta-motivo">Motivo <span className="text-destructive">*</span></Label>
            <Input
              id="acta-motivo"
              value={motivo}
              onChange={e => setMotivo(e.target.value)}
              placeholder="Ej. Vacaciones"
              maxLength={120}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={!motivo.trim()}>Generar PDF</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
