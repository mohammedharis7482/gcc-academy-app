import { demoConfig } from '@/config/demo';
import { AcademyOperationsPayload } from '@/types/operations';

export const seedAcademyOperations: AcademyOperationsPayload = {
  schedules: [
    {
      id: 'training-1', categoryId: 'u13', categoryName: demoConfig.player.category,
      date: demoConfig.timeline.currentDateIso, dateLabel: demoConfig.timeline.currentDateLabel,
      time: demoConfig.timeline.currentSessionTime, pitch: demoConfig.academy.primaryTrainingGround,
      coachId: 'coach-sandeep', coachName: demoConfig.player.headCoach, playerCount: 20,
      note: 'First touch and passing focus.', status: 'upcoming', publishedAt: '10 July 2026, 6:00 PM', source: 'seed',
    },
    {
      id: 'attendance-07-jul', categoryId: 'u13', categoryName: demoConfig.player.category,
      date: '2026-07-07', dateLabel: 'Tuesday, 7 July 2026', time: '5:00 PM–6:30 PM',
      pitch: demoConfig.academy.primaryTrainingGround, coachId: 'coach-sandeep', coachName: demoConfig.player.headCoach,
      playerCount: 20, note: 'Receiving under pressure.', status: 'completed', publishedAt: '6 July 2026, 6:00 PM', source: 'seed',
    },
    {
      id: 'attendance-u10-08-jul', categoryId: 'u10', categoryName: 'U10 Foundation Squad',
      date: '2026-07-08', dateLabel: 'Wednesday, 8 July 2026', time: '8:00 AM–9:15 AM',
      pitch: demoConfig.academy.primaryTrainingGround, coachId: 'coach-junaid', coachName: 'Junaid',
      playerCount: 20, note: 'First touch and movement.', status: 'completed', publishedAt: '7 July 2026, 6:00 PM', source: 'seed',
    },
    {
      id: 'attendance-u15-08-jul', categoryId: 'u15', categoryName: 'U15 Performance Squad',
      date: '2026-07-08', dateLabel: 'Wednesday, 8 July 2026', time: '6:30 PM–8:00 PM',
      pitch: demoConfig.academy.primaryTrainingGround, coachId: 'coach-ramshad', coachName: 'Ramshad',
      playerCount: 20, note: 'Compact defending.', status: 'completed', publishedAt: '7 July 2026, 6:00 PM', source: 'seed',
    },
    {
      id: 'training-u10-12-jul', categoryId: 'u10', categoryName: 'U10 Foundation Squad',
      date: '2026-07-12', dateLabel: 'Sunday, 12 July 2026', time: '8:00 AM–9:15 AM',
      pitch: demoConfig.academy.primaryTrainingGround, coachId: 'coach-junaid', coachName: 'Junaid',
      playerCount: 20, note: 'Ball mastery and coordination.', status: 'upcoming', publishedAt: '10 July 2026, 6:00 PM', source: 'seed',
    },
    {
      id: 'training-u15-13-jul', categoryId: 'u15', categoryName: 'U15 Performance Squad',
      date: '2026-07-13', dateLabel: 'Monday, 13 July 2026', time: '6:30 PM–8:00 PM',
      pitch: demoConfig.academy.primaryTrainingGround, coachId: 'coach-ramshad', coachName: 'Ramshad',
      playerCount: 20, note: 'Pressing and transition.', status: 'upcoming', publishedAt: '10 July 2026, 6:00 PM', source: 'seed',
    },
  ],
  announcements: [],
  assignments: [
    {
      id: 'assignment-ayaan-ball-control', sessionId: 'ball-control-basics', targetType: 'player', targetIds: ['player-ayaan'],
      assignedById: 'coach-ramshad', assignedByName: 'Ramshad', assignedAt: '2026-07-07T12:00:00.000Z',
      message: 'Review close control before the next technical session.', source: 'seed',
    },
    {
      id: 'assignment-u13-weak-foot', sessionId: 'weak-foot-passing-drill', targetType: 'category', targetIds: ['u13'],
      assignedById: 'coach-sandeep', assignedByName: 'Sandeep', assignedAt: '2026-07-10T12:00:00.000Z',
      message: 'Complete this Academy Session before the next technical review.', dueDate: '18 July 2026', source: 'seed',
    },
  ],
};

