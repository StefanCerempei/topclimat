import { Link } from 'react-router-dom';
import { useLang, fmtLei, serviceName, serviceDesc } from '../i18n';
import { useSite } from '../context/SiteContext';

/** Serviciile active, din Setări (editabile în panou). */
export function useServices() {
    return useSite().services;
}

export default function ServicesPage() {
    const { t, p, lang } = useLang();
    const services = useServices();

    return (
        <div className="page">
            <div className="wrap">
                <header className="page-head">
                    <h1>{t.services.title}</h1>
                    <p className="section-lead">{t.services.lead}</p>
                </header>
                <div className="service-list">
                    {services.map((s) => (
                        <article key={s.code} className="service-row">
                            <div>
                                <h2>{serviceName(s, lang)}</h2>
                                {serviceDesc(s, lang) && <p>{serviceDesc(s, lang)}</p>}
                            </div>
                            <div className="service-side">
                                <p className="service-price">
                                    {s.fromMdl ? (
                                        <>
                                            <small>{t.common.from}</small> {fmtLei(s.fromMdl)} {t.common.lei}
                                            {s.perUnit && <small className="per-unit">{t.common.perUnit}</small>}
                                        </>
                                    ) : (
                                        t.common.free
                                    )}
                                </p>
                                <Link to={p(`/programare?serviciu=${s.code}`)} className="btn btn-primary">
                                    {t.services.book}
                                </Link>
                            </div>
                        </article>
                    ))}
                </div>
            </div>
        </div>
    );
}
