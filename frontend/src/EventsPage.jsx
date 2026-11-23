import atticaTemple from './assets/attica-temple.png';
import React from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';

// --- Reusable Components ---

// StepCard Component (Card for each step)
const StepCard = ({ number, title, description, delay }) => {
    const cardVariants = {
        hidden: { opacity: 0, y: 30 },
        visible: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.5, delay, ease: "easeOut" }
        }
    };

    return (
        <Motion.div
            variants={cardVariants}
            whileHover={{
                scale: 1.03,
                y: -5,
                boxShadow: '0px 20px 30px -10px rgba(0,0,0,0.15)',
                borderColor: 'rgb(var(--color-action-primary))'
            }}
            className="flex items-start space-x-6 p-6 bg-white rounded-2xl border-2 border-transparent transition-all duration-300 shadow-md"
        >
            <div className="flex-shrink-0">
                {/* The step number */}
                <span className="text-5xl font-extrabold text-action-primary">{number}</span>
            </div>
            <div>
                <h3 className="text-2xl font-semibold text-gray-900">{title}</h3>
                <p className="mt-2 text-lg text-gray-500 leading-relaxed">{description}</p>
            </div>
        </Motion.div>
    );
};

// Main EventsPage Component
export default function EventsPage() {
    const steps = [
        {
            number: 1,
            title: 'Tell us about your event',
            description: 'Share some basic info, like where it is and how many people will be attending your event.',
        },
        {
            number: 2,
            title: 'Make it stand out',
            description: 'Add 5 or more photos plus a title and description—we’ll help you out.',
        },
        {
            number: 3,
            title: 'Finish up and publish',
            description: 'Choose a starting price, verify a few details, then publish your listing.',
        },
    ];

    return (
        <div className="bg-white min-h-screen font-sans">
            {/* Header */}
            <header className="fixed top-0 left-0 right-0 bg-white z-20">
                <div className="flex items-center justify-between p-6 border-b border-gray-200">
                     <img src={atticaTemple} alt="Attica" className="h-[25px] w-[45px] object-contain" />
                    <button
                         onClick={() => alert('Are you sure you want to exit setup?')}
                         className="px-4 py-2 text-sm font-semibold text-gray-800 bg-gray-100 rounded-full hover:bg-gray-200"
                    >
                        Exit
                    </button>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="pt-20">
                 <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[calc(100vh-80px)]">
                    {/* Left Side: Hero Image and Title */}
                    <div className="relative flex items-center justify-center bg-gray-800 text-white p-8 lg:p-12">
                         <Motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.5 }}
                            transition={{ duration: 1.5 }}
                            className="absolute inset-0 z-0"
                         >
                            <img
                                src="https://images.pexels.com/photos/3379934/pexels-photo-3379934.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2"
                                alt="Vibrant event setup"
                                className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
                        </Motion.div>
                        <Motion.h1
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
                            className="relative z-10 text-6xl md:text-7xl font-bold leading-tight"
                            style={{ textShadow: '2px 3px 10px rgba(0,0,0,0.5)' }}
                        >
                           It's easy to get<br />started on Attica
                        </Motion.h1>
                    </div>

                    {/* Right Side: Steps */}
                    <Motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.8, delay: 0.4 }}
                        className="flex flex-col justify-center p-8 lg:p-24"
                    >
                        <div className="space-y-16">
                            {steps.map((step, index) => (
                                <StepCard key={step.number} {...step} delay={0.5 + index * 0.3} />
                            ))}
                        </div>
                    </Motion.div>
                </div>
            </main>

            {/* Footer */}
            <footer className="fixed bottom-0 left-0 right-0 bg-white z-20">
                <div className="w-full bg-gray-200 h-1.5">
                    <Motion.div
                        className="bg-pink-600 h-1.5"
                        initial={{ width: '0%' }}
                        animate={{ width: '0%' }}
                        transition={{ duration: 1, ease: "easeInOut" }}
                    >
                    </Motion.div>
                </div>
                <div className="flex justify-end p-6 border-t border-gray-200">
                    <Link to="/createEvent">
                        <Motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="px-8 py-4 text-white bg-pink-600 rounded-lg font-semibold hover:bg-pink-700"
                        >
                            Get started
                        </Motion.button>
                    </Link>
                </div>
            </footer>
        </div>
    );
}