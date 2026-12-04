import React, { useEffect, useMemo, useRef, useState } from 'react';

// ---------------------------------------------------------------------------
// Campos "inteligentes" do portal: calendário próprio, máscaras, upload de logo.
// ---------------------------------------------------------------------------

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function toIso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fromIso(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateBR(iso) {
  const d = fromIso(iso);
  return d ? d.toLocaleDateString('pt-BR') : '';
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function useOutside(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const handle = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    const key = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', handle);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', handle);
      document.removeEventListener('keydown', key);
    };
  }, [ref, open, onClose]);
}

/**
 * Calendário próprio (pt-BR) com atalhos. Valor e onChange em ISO (yyyy-mm-dd).
 * `shortcuts`: [{ label, days }] relativos a hoje.
 */
export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Escolher data',
  min,
  shortcuts = [
    { label: 'Hoje', days: 0 },
    { label: '+7 dias', days: 7 },
    { label: '+15 dias', days: 15 },
    { label: '+30 dias', days: 30 },
  ],
  required,
  disabled,
}) {
  const [open, setOpen] = useState(false);
  const selected = fromIso(value);
  const [view, setView] = useState(() => selected || new Date());
  const ref = useRef(null);
  useOutside(ref, open, () => setOpen(false));

  useEffect(() => {
    if (open) setView(fromIso(value) || new Date());
  }, [open, value]);

  const days = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const start = addDays(first, -first.getDay());
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [view]);

  const todayIso = toIso(new Date());
  const minDate = fromIso(min);
  const pick = (d) => {
    onChange(toIso(d));
    setOpen(false);
  };

  return (
    <div className={`fx-date${open ? ' is-open' : ''}`} ref={ref}>
      <button
        id={id}
        type="button"
        className="fx-date__trigger"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
        <span className={value ? '' : 'is-placeholder'}>
          {value ? selected.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : placeholder}
        </span>
      </button>
      {required && <input tabIndex={-1} className="fx-hidden-required" value={value || ''} onChange={() => {}} required aria-hidden="true" />}
      {open && (
        <div className="fx-date__pop" role="dialog" aria-label="Escolher data">
          <div className="fx-date__head">
            <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))} aria-label="Mês anterior">‹</button>
            <strong>
              {MONTHS[view.getMonth()]} {view.getFullYear()}
            </strong>
            <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))} aria-label="Próximo mês">›</button>
          </div>
          <div className="fx-date__grid">
            {WEEKDAYS.map((w, i) => (
              <span key={`w${i}`} className="fx-date__wd">{w}</span>
            ))}
            {days.map((d) => {
              const iso = toIso(d);
              const outside = d.getMonth() !== view.getMonth();
              const blocked = minDate && d < minDate;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={blocked}
                  className={[
                    'fx-date__day',
                    outside && 'is-outside',
                    iso === value && 'is-selected',
                    iso === todayIso && 'is-today',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => pick(d)}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          {shortcuts?.length > 0 && (
            <div className="fx-date__shortcuts">
              {shortcuts.map((s) => (
                <button key={s.label} type="button" onClick={() => pick(addDays(new Date(), s.days))}>
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Máscaras ----------

export function maskPhone(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Campo de e-mail que avisa na hora se o endereço parece inválido. */
export function EmailInput({ value, onChange, ...props }) {
  const [touched, setTouched] = useState(false);
  const invalid = touched && value && !EMAIL_RE.test(value);
  return (
    <>
      <input
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value.trim())}
        onBlur={() => setTouched(true)}
        aria-invalid={invalid || undefined}
        autoComplete="email"
        {...props}
      />
      {invalid && <small className="fx-error">Confira o e-mail.</small>}
    </>
  );
}

export function PhoneInput({ value, onChange, ...props }) {
  return (
    <input
      type="tel"
      inputMode="tel"
      value={value}
      placeholder="(31) 90000-0000"
      onChange={(e) => onChange(maskPhone(e.target.value))}
      {...props}
    />
  );
}

// ---------- Logo ----------

/** Reduz a imagem (máx. 640 px) e devolve dataURL PNG. */
async function shrinkImage(file, max = 640) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function LogoUpload({ value, onChange, label = 'Logo do cliente' }) {
  const ref = useRef(null);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');

  const handle = async (file) => {
    setError('');
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setError('Use PNG, JPG, WebP ou SVG.');
      return;
    }
    try {
      onChange(await shrinkImage(file));
    } catch {
      setError('Não consegui ler esta imagem.');
    }
  };

  return (
    <div
      className={`fx-logo${drag ? ' is-drag' : ''}${value ? ' has-value' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files?.[0]);
      }}
    >
      {value ? (
        <img src={value} alt={label} className="fx-logo__preview" />
      ) : (
        <span className="fx-logo__empty" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="m21 15-5-5L5 21" />
          </svg>
        </span>
      )}
      <div className="fx-logo__text">
        <strong>{value ? 'Logo carregada' : label}</strong>
        <small>{error || (value ? 'Aparece no topo da proposta.' : 'Arraste a imagem ou clique para escolher.')}</small>
      </div>
      <div className="fx-logo__actions">
        <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => ref.current?.click()}>
          {value ? 'Trocar' : 'Escolher'}
        </button>
        {value && (
          <button type="button" className="admin-btn admin-btn--sm admin-btn--secondary" onClick={() => onChange(null)}>
            Remover
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => handle(e.target.files?.[0])} />
    </div>
  );
}

// ---------- Pix ----------

function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Lê um código Pix "copia e cola": valida o CRC e extrai valor e recebedor. */
export function parsePix(code) {
  const text = String(code || '').trim();
  if (/^https?:\/\//i.test(text)) return { kind: 'link' };
  if (!/^000201/.test(text)) return { kind: 'invalid' };
  const body = text.slice(0, -4);
  if (!body.endsWith('6304') || crc16(body) !== text.slice(-4).toUpperCase()) return { kind: 'invalid' };
  const out = { kind: 'pix' };
  let i = 0;
  while (i < body.length - 4) {
    const id = body.slice(i, i + 2);
    const len = parseInt(body.slice(i + 2, i + 4), 10);
    const value = body.slice(i + 4, i + 4 + len);
    if (id === '54') out.amountCents = Math.round(parseFloat(value) * 100);
    if (id === '59') out.name = value;
    if (!Number.isFinite(len)) break;
    i += 4 + len;
  }
  return out;
}

const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Pix da fatura: "auto" gera o código com a chave cadastrada em Meus dados e o valor da fatura;
 * ou cola um código/ link, que é conferido na hora.
 */
export function PixField({ value, onChange, totalCents, hasPixKey = true, onConfigure }) {
  const auto = value === 'auto';
  const parsed = !auto && value ? parsePix(value) : null;
  return (
    <div className="fx-pix">
      <div className="fx-pix__modes" role="radiogroup" aria-label="Forma do Pix">
        <button type="button" role="radio" aria-checked={auto} className={auto ? 'is-active' : ''} onClick={() => onChange('auto')}>
          <strong>Gerar automaticamente</strong>
          <small>QR e código com o valor exato, pela sua chave Pix</small>
        </button>
        <button type="button" role="radio" aria-checked={!auto} className={!auto ? 'is-active' : ''} onClick={() => onChange('')}>
          <strong>Colar código ou link</strong>
          <small>Do app do banco ou de um link de pagamento</small>
        </button>
      </div>
      {auto ? (
        hasPixKey ? (
          <p className="fx-pix__note fx-pix__note--ok">
            <i className="fas fa-bolt" aria-hidden="true" /> O código Pix de {brlFmt.format((totalCents || 0) / 100)} será gerado ao salvar.
          </p>
        ) : (
          <p className="fx-pix__note fx-pix__note--warn">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" /> Cadastre sua chave Pix em Meus dados para gerar o código.
            {onConfigure && (
              <button type="button" className="fx-pix__link" onClick={onConfigure}>Cadastrar agora</button>
            )}
          </p>
        )
      ) : (
        <>
          <input value={value} onChange={(e) => onChange(e.target.value.trim())} placeholder="00020126… ou https://…" spellCheck={false} className="fx-pix__input" />
          {parsed?.kind === 'pix' && (
            <p className={`fx-pix__note ${parsed.amountCents && totalCents && parsed.amountCents !== totalCents ? 'fx-pix__note--warn' : 'fx-pix__note--ok'}`}>
              <i className="fas fa-circle-check" aria-hidden="true" /> Código Pix válido
              {parsed.name ? ` · ${parsed.name}` : ''}
              {parsed.amountCents ? ` · ${brlFmt.format(parsed.amountCents / 100)}` : ' · sem valor fixo'}
              {parsed.amountCents && totalCents && parsed.amountCents !== totalCents ? ` (a fatura soma ${brlFmt.format(totalCents / 100)})` : ''}
            </p>
          )}
          {parsed?.kind === 'link' && <p className="fx-pix__note fx-pix__note--ok"><i className="fas fa-link" aria-hidden="true" /> Link de pagamento</p>}
          {parsed?.kind === 'invalid' && <p className="fx-pix__note fx-pix__note--bad"><i className="fas fa-circle-xmark" aria-hidden="true" /> Isto não parece um código Pix válido. Confira se copiou o código inteiro.</p>}
        </>
      )}
    </div>
  );
}
