import { useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { learningApi, queryKeys } from '../../api/endpoints';

// Loads one lesson from the URL /curriculum/:id/lesson/:module/:lesson.
// The lesson endpoint needs the course's own id, so the course loads first
// (it's usually already cached from the overview).
export function useLesson() {
  const params = useParams<{ id: string; module: string; lesson: string }>();
  const curriculumId = params.id ?? '';
  const moduleNumber = Number(params.module);
  const lessonNumber = Number(params.lesson);
  const validPosition = Number.isInteger(moduleNumber) && moduleNumber >= 1 && Number.isInteger(lessonNumber) && lessonNumber >= 1;

  const courseQuery = useQuery({
    queryKey: queryKeys.course(curriculumId),
    queryFn: () => learningApi.course(curriculumId),
  });
  const course = courseQuery.data;
  const ready = course?.generationStatus === 'ready';
  const ucId = course?._id ?? '';

  const lessonQuery = useQuery({
    queryKey: queryKeys.lesson(ucId, moduleNumber, lessonNumber),
    queryFn: () => learningApi.lesson(ucId, moduleNumber, lessonNumber),
    enabled: ready && validPosition,
  });

  const queryClient = useQueryClient();
  // After an answer or "mark complete", refresh everything that shows progress.
  function refreshProgress() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.course(curriculumId) }),
      queryClient.invalidateQueries({ queryKey: ['lesson', ucId] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.progress(ucId) }),
    ]);
  }

  return {
    curriculumId,
    moduleNumber,
    lessonNumber,
    validPosition,
    courseQuery,
    course,
    ready,
    ucId,
    lessonQuery,
    refreshProgress,
  };
}

export function lessonPath(curriculumId: string, moduleNumber: number, lessonNumber: number) {
  return `/curriculum/${curriculumId}/lesson/${moduleNumber}/${lessonNumber}`;
}
