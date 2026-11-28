import React, { useEffect, useState } from 'react';
import './GlassClock.css';

function GlassClock({ position = 'top-right' }) {
    const [time, setTime] = useState('');
    const [date, setDate] = useState('');
    const [day, setDay] = useState('');

    useEffect(() => {
        function updateTime() {
            const now = new Date();
            
            // Time
            let h = now.getHours();
            let m = now.getMinutes();
            let s = now.getSeconds();
            let session = "AM";
            
            // Ajustamos la lógica para el mediodía y la medianoche
            if (h >= 12) {
                session = "PM";
                if (h > 12) h = h - 12;
            } else if (h === 0) {
                h = 12;
            }
            
            h = (h < 10) ? "0" + h : h;
            m = (m < 10) ? "0" + m : m;
            s = (s < 10) ? "0" + s : s;
            
            setTime(`${h}:${m}:${s} ${session}`);
            
            // Date and Day
            setDate(now.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            }));
            
            setDay(now.toLocaleDateString(undefined, {
                weekday: 'long'
            }));
        }

        updateTime();
        const interval = setInterval(updateTime, 1000);
        return () => clearInterval(interval);
    }, []);

    const getPositionStyles = () => {
        const positions = {
            'top-left': { top: '5px', left: '5px' },
            'top-center': { top: '5px', left: '50%', transform: 'translateX(-50%)' },
            'top-right': { top: '5px', right: '5px' },
            'bottom-left': { bottom: '5px', left: '5px' },
            'bottom-center': { bottom: '5px', left: '50%', transform: 'translateX(-50%)' },
            'bottom-right': { bottom: '5px', right: '5px' },
        };
        return positions[position] || positions['top-right'];
    };

    return (
        <div className="glass-clock" style={getPositionStyles()}>
            <div className="dateDay">
                <div className="date">{date}</div>
                <div className="day">{day}</div>
            </div>
            <div className="time">{time}</div>
        </div>
    );
}

export default GlassClock;