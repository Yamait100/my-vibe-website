import Layout from "./Layout.jsx";

import Documents from "./Documents";

import Companies from "./Companies";

import CompanyDetail from "./CompanyDetail";

import Upload from "./Upload";

import GetStarted from "./GetStarted";

import Transactions from "./Transactions";

import Reporting from "./Reporting";

import Calculations from "./Calculations";

import TPLocalFile from "./TPLocalFile";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    Documents: Documents,
    
    Companies: Companies,
    
    CompanyDetail: CompanyDetail,
    
    Upload: Upload,
    
    GetStarted: GetStarted,
    
    Transactions: Transactions,
    
    Reporting: Reporting,
    
    Calculations: Calculations,
    
    TPLocalFile: TPLocalFile,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<Documents />} />
                
                
                <Route path="/Documents" element={<Documents />} />
                
                <Route path="/Companies" element={<Companies />} />
                
                <Route path="/CompanyDetail" element={<CompanyDetail />} />
                
                <Route path="/Upload" element={<Upload />} />
                
                <Route path="/GetStarted" element={<GetStarted />} />
                
                <Route path="/Transactions" element={<Transactions />} />
                
                <Route path="/Reporting" element={<Reporting />} />
                
                <Route path="/Calculations" element={<Calculations />} />
                
                <Route path="/TPLocalFile" element={<TPLocalFile />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}