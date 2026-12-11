import type { UserCurriculum } from '../../types/curriculum';
import type { PersonalizedOverviewData } from './PersonalizedOverview';

export function overviewFromCourse(course: UserCurriculum): PersonalizedOverviewData {
  return {
    courseTitle: course.courseTitle,
    summary: course.metadata.summary,
    learningObjectives: course.metadata.learningObjectives,
    keyTakeaways: course.metadata.keyTakeaways,
    sourceType: course.metadata.sourceType,
    estimatedTotalDuration: course.metadata.estimatedTotalDuration,
    totalModules: course.totalModules,
    overallProgress: course.overallProgress,
    modules: course.modules.map((module) => ({
      moduleNumber: module.moduleNumber,
      moduleTitle: module.moduleTitle,
      lessons: module.lessons.map((lesson) => ({
        lessonNumber: lesson.lessonNumber,
        lessonTitle: lesson.lessonTitle,
        duration: lesson.duration,
        isCompleted: lesson.isCompleted,
      })),
    })),
  };
}
