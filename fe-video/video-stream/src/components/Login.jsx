// FILE: src/components/Login.jsx
import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import api from '../api/axiosInstance'; // <-- ADDED THIS IMPORT

const Login = ({ setactive }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    
    // Tune into context
    const { login } = useContext(AuthContext);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(''); 
        
        try {
            // 1. MAKE THE API CALL TO YOUR BACKEND
            const response = await api.post("/login", { email, password });
            
            // 2. If backend says OK, pass the user data into React Memory
            login(response.data.user);
            
            // 3. Go to landing page
            setactive('landing');
        } catch (err) {
            console.error("Login Error:", err);
            setError('Invalid credentials. Please try again.');
        }
    };

    return (
        <div style={{ minHeight: '100vh', padding: '100px 8vw', color: 'var(--text-color)', background: 'var(--bg-color)' }}>
            <button 
                onClick={() => setactive('landing')} 
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '5px' }}
            >
                ← Back to Browse
            </button>

            <h2>Login to MovieFlix</h2>
            {error && <p style={{ color: 'var(--text-muted)', fontWeight: 'bold' }}>{error}</p>}
            
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', width: '300px', gap: '15px' }}>
                <input 
                    type="email" 
                    placeholder="Email" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    required 
                    style={{ padding: '10px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--surface-color)', color: 'var(--text-color)' }}
                />
                <input 
                    type="password" 
                    placeholder="Password" 
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    required 
                    style={{ padding: '10px', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--surface-color)', color: 'var(--text-color)' }}
                />
                <button type="submit" style={{ padding: '12px', background: 'var(--accent-red)', color: 'var(--text-on-accent)', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Login
                </button>
            </form>

            <p style={{ marginTop: '20px', fontSize: '14px', color: 'var(--text-muted)' }}>
                Don't have an account?{' '}
                <button 
                    onClick={() => setactive('register')} 
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}
                >
                    Sign up here.
                </button>
            </p>
        </div>
    );
};

export default Login;
