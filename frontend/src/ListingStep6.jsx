import atticaTemple from './assets/attica-temple.png';
import React, {useEffect} from 'react';
import { useNavigate, useParams} from 'react-router-dom';
import { useEventCreation, getStepProgress } from './context/reactContext.jsx';
import EventBookingSummaryButton from './components/booking/EventBookingSummaryDrawer.jsx';
import { saveDraftAndExit } from './utils/wizardExit.js';

export default function ListingStep6_Event() {
    const navigate = useNavigate();
    const { setCurrentStep, saveAndExit, event, saveStep, getNextStep, getPreviousStep } = useEventCreation();

    useEffect(() => {
        setCurrentStep('step6');
    }, [setCurrentStep]);
    const { eventId } = useParams();
    const listingBase = eventId ? `/listing/${eventId}` : '/createEvent';
    const handleNext = async () => {
        const nextStep = getNextStep('step6');
        await saveStep(eventId || event?.id, 'step6', {}, nextStep);
        navigate(nextStep === 'review' ? `${listingBase}/review` : `${listingBase}/${nextStep}`);
    };

    const handleBack = () => {
        const prevStep = getPreviousStep('step6');
        navigate(`${listingBase}/${prevStep}`);
    };

    const handleSaveAndExit = async () => {
        await saveDraftAndExit({
            saveAndExit,
            draftId: eventId || event?.id,
            navigate,
        });
    };
  return (
    <div className="bg-white min-h-screen font-sans flex flex-col">
      {/* Header */}
      <header className="fixed top-[var(--strip-height)] left-[var(--rail-width)] right-0 bg-white z-20">
        <div className="flex items-center justify-between p-6">
          <a href="/"><img src={atticaTemple} alt="Attica" className="h-[25px] w-[45px] object-contain" /></a>
          <div className="flex items-center space-x-4">
            <EventBookingSummaryButton eventDraftId={eventId} />
            <button
              className="px-4 py-2 text-sm font-semibold text-gray-800 bg-gray-100 rounded-full hover:bg-gray-200"
              onClick={handleSaveAndExit}
            >
              Save & exit
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow flex items-center justify-center pt-20 pb-28">
        <div className="w-full max-w-6xl mx-auto px-8">
          <div className="flex items-center justify-between space-x-16 min-[861px]:max-[1160px]:flex-col min-[861px]:max-[1160px]:space-x-0 min-[861px]:max-[1160px]:gap-8">
            <div className="w-1/2 min-[861px]:max-[1160px]:w-full">
              <p className="text-lg font-semibold text-gray-600 mb-2">Step 2</p>
              <h1 className="text-5xl font-bold text-gray-800 mb-6">Make your event stand out</h1>
              <p className="text-xl text-gray-600 leading-relaxed">
                  In this step, you’ll add your event's key features, plus 5 or more photos. Then, you’ll create a catchy title and a compelling description.
              </p>
            </div>
            <div className="w-1/2 min-[861px]:max-[1160px]:w-full">
              <img
                src="https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3"
                alt="A crowd enjoying a live music event"
                className="rounded-lg w-full h-auto object-cover"
                style={{ aspectRatio: '4/3' }}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Footer with Progress Bar */}
      <footer className="fixed bottom-0 left-[var(--rail-width)] right-0 bg-white z-20">
        <div className="w-full bg-gray-200 h-1.5"><div className="bg-black h-1.5" style={{ width: `${getStepProgress('step6')}%` }}></div></div>
        <div className="flex items-center justify-between p-4">
            <button onClick={handleBack}
                    className="font-semibold text-gray-800 underline hover:text-black">Back
            </button>
             <button onClick={handleNext}
                    className="px-8 py-3 text-white bg-gray-800 rounded-lg font-semibold hover:bg-black">Next
            </button>
        </div>
      </footer>
    </div>
  );
}
