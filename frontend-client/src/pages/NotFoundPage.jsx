import { Link } from 'react-router-dom';
import { useLang } from '../i18n';

export default function NotFoundPage() {
    const { t, p } = useLang();
    return (
        <div className="page wrap empty">
            <h1>{t.notFound.title}</h1>
            <Link to={p('/')} className="btn btn-primary">
                {t.notFound.home}
            </Link>
        </div>
    );
}
