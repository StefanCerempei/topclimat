import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { SiteProvider } from './context/SiteContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import ServicesPage from './pages/ServicesPage';
import BookingPage from './pages/BookingPage';
import ContactPage from './pages/ContactPage';
import CartPage from './pages/CartPage';
import ThanksPage from './pages/ThanksPage';
import NotFoundPage from './pages/NotFoundPage';
import './App.css';

// Panoul de administrare se încarcă separat: vizitatorii site-ului nu-l descarcă.
const AdminApp = lazy(() => import('./admin/AdminApp'));

// Aceleași pagini în română (/) și rusă (/ru)
const publicRoutes = (
    <>
        <Route index element={<HomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="catalog/:slug" element={<ProductPage />} />
        <Route path="servicii" element={<ServicesPage />} />
        <Route path="programare" element={<BookingPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="comanda" element={<CartPage />} />
        <Route path="multumim" element={<ThanksPage />} />
        <Route path="*" element={<NotFoundPage />} />
    </>
);

export default function App() {
    return (
        <Router>
            <SiteProvider>
            <CartProvider>
                <Routes>
                    <Route
                        path="/admin/*"
                        element={
                            <Suspense fallback={<div className="admin-boot">Se încarcă…</div>}>
                                <AdminApp />
                            </Suspense>
                        }
                    />
                    <Route path="/ru" element={<Layout />}>
                        {publicRoutes}
                    </Route>
                    <Route path="/" element={<Layout />}>
                        {publicRoutes}
                    </Route>
                </Routes>
            </CartProvider>
            </SiteProvider>
        </Router>
    );
}
