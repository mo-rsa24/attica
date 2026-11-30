// Synthetic route harness; the real page and Axios, without an auth service.
import React from 'react';
import '../../../src/index.css';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AuthContext from '../../../src/AuthContext';
import OrganizerProfilePage from '../../../src/OrganizerProfilePage';
const self = new URLSearchParams(location.search).has('self');
createRoot(document.getElementById('root')).render(
    <AuthContext.Provider value={{user: {id: self ? 901 : 902}, tokens: null}}>
        <MemoryRouter initialEntries={['/organizers/901']}>
            <Routes><Route path="/organizers/:id" element={<OrganizerProfilePage />} /></Routes>
        </MemoryRouter>
    </AuthContext.Provider>
);
