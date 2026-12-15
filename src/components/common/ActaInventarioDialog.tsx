import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Profile } from '@/types/types';

/**
 * Pide la dependencia destino antes de generar el acta de entrega de inventario.
 * Es un dato del formato que el sistema no guarda, por eso se escribe cada vez.
 */
export function ActaInventarioDialog({ perfil, onClose, onGenerar }: {
  /** Responsable del acta; null mantiene cerrado el diálogo. */
  perfil: Profile | null;
  onClose: () => void;
  onGenerar: (perfil: Profile, dependenciaDestino: string) => void;
}) {
  const [dependencia, setDependencia] = useState('');

  // La dependencia de un responsable no debe quedar escrita para el siguiente.
  useEffect(() => { setDependencia(''); }, [perfil?.id]);

  return (
    <Dialog open={!!perfil} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            if (!perfil) return;
            onGenerar(perfil, dependencia.trim());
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
            <Label htmlFor="acta-dependencia">Dependencia destino</Label>
            <Input
              id="acta-dependencia"
              value={dependencia}
              onChange={e => setDependencia(e.target.value)}
              placeholder="Proceso encargado de los activos"
              maxLength={120}
            />
            <p className="text-xs text-muted-foreground">
              Si la dejas vacía, el acta sale con la línea para llenarla a mano.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit">Generar PDF</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
