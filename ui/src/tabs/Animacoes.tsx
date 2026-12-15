import React from 'react';
import { useStore } from '../state/config';
import { ANIMS, CHRATOS_ANIMS } from '../lib/catalog';
import { IDLE_ANIMS } from '../lib/legacy';
import { Section, Fields, Field } from '../components/Section';
import { Slider } from '../components/Slider';
import { Toggle } from '../components/Toggle';
import { Button } from '../components/Button';

const QUICK: [string, string][] = [
  ['toggle:clickthrough', '🖱 Clicar através'], ['toggle:follow', '👀 Seguir mouse'],
  ['toggle:mic', '🎤 Microfone'],
];

export function Animacoes() {
  const { s, update, runAction } = useStore();
  const chratos = s.cfg.character === 'chratos';
  const list = chratos ? CHRATOS_ANIMS : ANIMS;
  const idle = s.cfg.settings.idle;
  const setIdle = (k: string, v: any) => update((d) => { d.cfg.settings.idle[k] = v; });
  const ids: string[] = (IDLE_ANIMS as any)[chratos ? 'chratos' : 'privada'];
  const flip = (id: string) => setIdle('off', idle.off.includes(id) ? idle.off.filter((x: string) => x !== id) : [...idle.off, id]);
  const tempo = (v: number) => (v < 60 ? `${v} s` : `${Math.floor(v / 60)} min${v % 60 ? ` ${v % 60} s` : ''}`);
  return (
    <div className="page" style={{ maxWidth: 980 }}>
      <Section title={chratos ? 'Animações do Chratos' : 'Animações'} desc="Toca na hora (também dá pra usar atalhos).">
        <div className="anim-grid">{list.map(([id, n]) => <Button key={id} size="big" onClick={() => runAction(`play:${id}`)}>{n}</Button>)}</div>
      </Section>
      <Section title="Animações automáticas">
        <Fields>
          <Field label="Ativar" tip="Toca uma animação sorteada sem comando. Não toca na pausa, durante a troca de cena nem em cima de outra animação."><Toggle checked={idle.enabled} onChange={(v) => setIdle('enabled', v)} /></Field>
          <Field label="Intervalo médio" tip="Cada espera é sorteada entre metade e uma vez e meia deste valor. Se você estiver falando, aguarda uma brecha de 1 s, por até 20 s."><Slider value={idle.every} min={15} max={900} step={15} display={tempo(idle.every)} disabled={!idle.enabled} onChange={(v) => setIdle('every', v)} /></Field>
          <Field label="Sorteio" tip="Animações que podem ser sorteadas. Clique para incluir ou excluir.">
            <div className="chips">{list.filter(([id]) => ids.includes(id)).map(([id, n]) => <button key={id} className={idle.off.includes(id) ? '' : 'sel'} aria-pressed={!idle.off.includes(id)} disabled={!idle.enabled} onClick={() => flip(id)}>{n}</button>)}</div>
          </Field>
        </Fields>
      </Section>
      <Section title="Controles rápidos">
        <div className="anim-grid">{QUICK.map(([v, n]) => <Button key={v} size="big" onClick={() => runAction(v)}>{n}</Button>)}</div>
      </Section>
    </div>
  );
}
