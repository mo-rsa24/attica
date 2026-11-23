type Step1 = { name: string; start_date: string; [key: string]: unknown };

/** Draft steps holding the six values the server requires before a first publish. */
export function publishableSteps(step1: Step1, step4?: Record<string, unknown>) {
  const fourHours = 4 * 60 * 60 * 1000;
  return {
    step1: {
      guest_count: 50,
      end_date: new Date(new Date(step1.start_date).getTime() + fourHours).toISOString(),
      description: 'An event used by a browser test.',
      region: 'Gauteng',
      ...step1,
    },
    step4: step4 ?? { location: { lat: -26.1076, lon: 28.0567, address: '1 Test Road, Sandton, Gauteng' } },
  };
}
