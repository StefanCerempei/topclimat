import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useLang, fmtLei } from '../i18n';

let cache = null;

/** Lista serviciilor cu prețuri, de la server (o singură cerere pe sesiune). */
export function useServices() {
    const [services, setServices] = useState(cache || []);
    useEffect(() => {
        if (cache) return;
        api.services()
            .then((d) => {
                cache = d.services;
                setServices(d.services);
            })
            .catch(() => {});
    }, []);
    return services;
}

export default function ServicesPage() {
    const { t, p } = useLang();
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
                                <h2>{t.services.names[s.code]}</h2>
                                <p>{t.services.desc[s.code]}</p>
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
