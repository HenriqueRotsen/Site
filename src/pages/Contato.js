import '../App.css';
import '../styles/Home.css';
import '../styles/Contato.css';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Reveal from '../components/Reveal';
import { CONTACT_EMAIL, WHATSAPP_DISPLAY, whatsappLink, apiUrl } from '../config/contact';

const CONTACT_API_URL = apiUrl(process.env.REACT_APP_CONTACT_API_URL, 'https://contact-api.henriquerotsen.com.br');

const CHANNELS = [
  { key: 'email', icon: 'far fa-envelope', value: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
  { key: 'whatsapp', icon: 'fab fa-whatsapp', value: WHATSAPP_DISPLAY, href: whatsappLink() },
  { key: 'linkedin', icon: 'fab fa-linkedin-in', value: 'henrique-rotsen-santos-ferreira', href: 'https://www.linkedin.com/in/henrique-rotsen-santos-ferreira/' },
  { key: 'github', icon: 'fab fa-github', value: 'HenriqueRotsen', href: 'https://github.com/HenriqueRotsen' },
];

const PROJECT_TYPES = ['sistema', 'site', 'seguranca', 'ia', 'outro'];

export const Contato = () => {
  const { t, i18n } = useTranslation();
  const [projectType, setProjectType] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
    website: '',
  });

  const [submissionStatus, setSubmissionStatus] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationErrors = {};

    if (!formData.name) {
      validationErrors.name = t('contato.erroNome');
    }
    if (!formData.email) {
      validationErrors.email = t('contato.erroEmail');
    }
    if (!formData.message) {
      validationErrors.message = t('contato.erroMensagem');
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmissionStatus('');
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    setSubmissionStatus('');

    try {
      const response = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          message: projectType
            ? `[${t(`contato.tipo_${projectType}`)}]\n\n${formData.message.trim()}`
            : formData.message.trim(),
          website: formData.website,
          lang: i18n.language?.startsWith('en') ? 'en' : 'pt',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }

      setIsSuccess(true);
      setSubmissionStatus(t('contato.emailSucesso'));
      setFormData({
        name: '',
        email: '',
        message: '',
        website: '',
      });
      setProjectType('');
    } catch (error) {
      setIsSuccess(false);
      setSubmissionStatus(`${t('contato.emailErro')} ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="home-page contato-page">
      <section className="ct">
        <div className="ct__glow" aria-hidden="true" />
        <div className="hx-shell ct__grid">
          {/* ---------- Chamada e canais ---------- */}
          <div className="ct__intro">
            <p className="hx-eyebrow hx-intro" style={{ animationDelay: '120ms' }}>
              {t('contato.eyebrow')}
            </p>
            <h1 className="ct__title hx-intro" style={{ animationDelay: '240ms' }}>
              {t('contato.titulo1')} <em>{t('contato.tituloDestaque')}</em>
            </h1>
            <p className="hx-text ct__lead hx-intro" style={{ animationDelay: '360ms' }}>
              {t('contato.subtitulo')}
            </p>

            <ul className="ct__channels hx-intro" style={{ animationDelay: '480ms' }}>
              {CHANNELS.map((channel) => (
                <li key={channel.key}>
                  <a
                    href={channel.href}
                    className="ct-channel"
                    {...(channel.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <span className="ct-channel__icon" aria-hidden="true">
                      <i className={channel.icon} />
                    </span>
                    <span className="ct-channel__body">
                      <span className="ct-channel__label">{t(`contato.canal_${channel.key}`)}</span>
                      <span className="ct-channel__value">{channel.value}</span>
                    </span>
                    <i className="fas fa-arrow-right ct-channel__arrow" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>

            <Reveal className="ct__next">
              <p className="ct__next-title">{t('contato.depoisTitulo')}</p>
              <ol>
                {['d1', 'd2', 'd3'].map((key, index) => (
                  <li key={key}>
                    <span className="ct__next-num">{index + 1}</span>
                    <span>{t(`contato.${key}`)}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>

          {/* ---------- Formulário ---------- */}
          <div className="ct-card hx-intro" style={{ animationDelay: '300ms' }}>
            <p className="ct-card__title">{t('contato.formTitulo')}</p>
            <p className="ct-card__subtitle">{t('contato.formSubtitulo')}</p>

            <form className="ct-form" onSubmit={handleSubmit} noValidate>
              <fieldset className="ct-types">
                <legend>{t('contato.tipoLabel')}</legend>
                <div className="ct-types__list">
                  {PROJECT_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      className={`ct-type${projectType === type ? ' is-active' : ''}`}
                      aria-pressed={projectType === type}
                      onClick={() => setProjectType(projectType === type ? '' : type)}
                      disabled={isSubmitting}
                    >
                      {t(`contato.tipo_${type}`)}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="ct-form__row">
                <div className={`ct-field${errors.name ? ' ct-field--error' : ''}`}>
                  <label htmlFor="name">{t('contato.labelNome')}</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    placeholder={t('contato.placeholderNome')}
                    value={formData.name}
                    onChange={handleChange}
                    autoComplete="name"
                    disabled={isSubmitting}
                  />
                  {errors.name && <p className="ct-field__error">{errors.name}</p>}
                </div>

                <div className={`ct-field${errors.email ? ' ct-field--error' : ''}`}>
                  <label htmlFor="email">{t('contato.labelEmail')}</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    placeholder={t('contato.placeholderEmail')}
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    disabled={isSubmitting}
                  />
                  {errors.email && <p className="ct-field__error">{errors.email}</p>}
                </div>
              </div>

              <div className={`ct-field${errors.message ? ' ct-field--error' : ''}`}>
                <label htmlFor="message">{t('contato.labelMensagem')}</label>
                <textarea
                  id="message"
                  name="message"
                  placeholder={t('contato.placeholderMensagem')}
                  value={formData.message}
                  onChange={handleChange}
                  rows={6}
                  disabled={isSubmitting}
                />
                {errors.message && <p className="ct-field__error">{errors.message}</p>}
              </div>

              <div className="ct-field ct-field--honeypot" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                  type="text"
                  id="website"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <button type="submit" className="hx-btn hx-btn--solid ct-submit" disabled={isSubmitting}>
                {isSubmitting ? t('contato.enviando') : t('contato.botao')}
                {!isSubmitting && <i className="fas fa-paper-plane" aria-hidden="true" />}
              </button>

              {submissionStatus && (
                <p
                  className={`ct-status ${isSuccess ? 'ct-status--success' : 'ct-status--error'}`}
                  role="status"
                >
                  <i className={isSuccess ? 'fas fa-check' : 'fas fa-triangle-exclamation'} aria-hidden="true" />
                  {submissionStatus}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
