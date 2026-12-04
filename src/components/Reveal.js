import React, { useEffect, useRef, useState } from 'react';

/** Mostra o conteúdo com uma transição suave quando ele entra na tela. */
export default function Reveal({
  as: Component = 'div',
  children,
  className = '',
  delay = 0,
  variant = 'up',
  style,
  ...props
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Component
      ref={ref}
      className={`fx fx-${variant}${visible ? ' fx-in' : ''}${className ? ` ${className}` : ''}`}
      style={{ ...style, transitionDelay: delay ? `${delay}ms` : undefined }}
      {...props}
    >
      {children}
    </Component>
  );
}
