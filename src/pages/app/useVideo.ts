import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_URL } from '../../api/client';
import { queryKeys, videoApi } from '../../api/endpoints';
import type { UserCurriculum } from '../../types/curriculum';
import type { VideoStatusResponse } from '../../types/heygen';

const POLL_MS = 4000;

export function wantsVideo(course: Pick<UserCurriculum, 'preferences'> | undefined | null) {
  const pref = course?.preferences.mediaPreference;
  return pref === 'video' || pref === 'mixed';
}

// Video and image links may be relative to the server (the fake provider's
// sample clip is /static/...), so resolve them against the API address.
export function mediaUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url, API_URL).toString();
  } catch {
    return url;
  }
}

function stillWorking(status: VideoStatusResponse | undefined) {
  if (!status) return false;
  if (status.videoGenerationStatus === 'in_progress') return true;
  // An avatar is chosen but the videos haven't been queued yet (the course
  // text was still being written): they start any moment now.
  return (
    status.videoGenerationStatus === 'not_started' &&
    !!status.avatar.avatarId &&
    status.generationStatus !== 'failed'
  );
}

// Per-lesson video progress for a course. Polls while videos are being made.
export function useVideoStatus(ucId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.videoStatus(ucId),
    queryFn: () => videoApi.status(ucId),
    enabled: enabled && !!ucId,
    refetchInterval: (query) => (stillWorking(query.state.data) ? POLL_MS : false),
  });
}

// Choose (or re-choose, or retry with) a course's avatar.
export function useChooseAvatar(curriculumId: string, ucId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { avatarId: string; voiceId?: string }) => videoApi.choose(ucId, body),
    onSuccess: (status) => {
      queryClient.setQueryData(queryKeys.videoStatus(ucId), status);
      void queryClient.invalidateQueries({ queryKey: queryKeys.course(curriculumId) });
      void queryClient.invalidateQueries({ queryKey: ['lesson', ucId] });
    },
  });
}
