import { normalizeText } from "@/lib/normalization";
import { type ParsedQuery } from "@/lib/schemas";

export type RankingCandidate = {
  id: string;
  spotifyUri: string;
  title: string;
  language: string | null;
  note: string | null;
  year: number | null;
  album: string | null;
  artists: string[];
  tags: string[];
};

export type RankedTrack = {
  trackId: string;
  spotifyUri: string;
  title: string;
  artists: string[];
  album: string | null;
  year: number | null;
  score: number;
  reasons: string[];
};

type LanguageMatchResult = {
  matched: boolean;
  reason: string | null;
};

function artistMatches(candidateArtists: string[], artistFilter: string) {
  const target = normalizeText(artistFilter);
  return candidateArtists.some((artist) => {
    const normalizedArtist = normalizeText(artist);
    return normalizedArtist === target || normalizedArtist.includes(target) || target.includes(normalizedArtist);
  });
}

function languageMatches(candidate: RankingCandidate, languageFilter: string) {
  const target = normalizeText(languageFilter);

  if (!target) {
    return {
      matched: false,
      reason: null,
    } satisfies LanguageMatchResult;
  }

  if (normalizeText(candidate.language) === target) {
    return {
      matched: true,
      reason: `matched language "${languageFilter}"`,
    } satisfies LanguageMatchResult;
  }

  const matchingTag = candidate.tags.find((tag) => normalizeText(tag) === target);

  if (matchingTag) {
    return {
      matched: true,
      reason: `matched language "${languageFilter}" via tag`,
    } satisfies LanguageMatchResult;
  }

  return {
    matched: false,
    reason: null,
  } satisfies LanguageMatchResult;
}

function scoreSoftTags(candidate: RankingCandidate, parsedQuery: ParsedQuery) {
  let score = 0;
  const reasons: string[] = [];
  const normalizedTags = candidate.tags.map((tag) => normalizeText(tag));
  const normalizedNote = normalizeText(candidate.note);

  for (const softTag of parsedQuery.soft_tags) {
    const normalizedSoftTag = normalizeText(softTag);

    if (!normalizedSoftTag) {
      continue;
    }

    const exactMatch = normalizedTags.find((tag) => tag === normalizedSoftTag);
    if (exactMatch) {
      score += 10;
      reasons.push(`matched tag "${softTag}"`);
      continue;
    }

    const partialMatch = normalizedTags.find(
      (tag) => tag.includes(normalizedSoftTag) || normalizedSoftTag.includes(tag),
    );

    if (partialMatch) {
      score += 4;
      reasons.push(`matched related tag "${softTag}"`);
      continue;
    }

    if (normalizedNote && normalizedNote.includes(normalizedSoftTag)) {
      score += 2;
      reasons.push(`note mentions "${softTag}"`);
    }
  }

  for (const excludedTag of parsedQuery.exclude_tags) {
    const normalizedExcludedTag = normalizeText(excludedTag);
    if (normalizedNote && normalizedNote.includes(normalizedExcludedTag)) {
      score -= 8;
      reasons.push(`note hints at excluded mood "${excludedTag}"`);
    }
  }

  return {
    score,
    reasons,
  };
}

export function rankTracks(candidates: RankingCandidate[], parsedQuery: ParsedQuery) {
  const results: RankedTrack[] = [];
  const excluded = parsedQuery.exclude_tags.map((tag) => normalizeText(tag));
  const hasHardFilters = Boolean(
    parsedQuery.hard_filters.artist ||
      parsedQuery.hard_filters.language ||
      parsedQuery.hard_filters.year_start ||
      parsedQuery.hard_filters.year_end,
  );

  for (const candidate of candidates) {
    const reasons: string[] = [];
    const normalizedTags = candidate.tags.map((tag) => normalizeText(tag));

    if (excluded.some((tag) => normalizedTags.includes(tag))) {
      continue;
    }

    if (parsedQuery.hard_filters.artist) {
      const matchesArtist = artistMatches(candidate.artists, parsedQuery.hard_filters.artist);
      if (!matchesArtist) {
        continue;
      }
      reasons.push(`matched artist filter "${parsedQuery.hard_filters.artist}"`);
    }

    if (parsedQuery.hard_filters.language) {
      const languageMatch = languageMatches(candidate, parsedQuery.hard_filters.language);

      if (!languageMatch.matched) {
        continue;
      }

      reasons.push(languageMatch.reason);
    }

    if (parsedQuery.hard_filters.year_start || parsedQuery.hard_filters.year_end) {
      const year = candidate.year;
      if (!year) {
        continue;
      }

      if (parsedQuery.hard_filters.year_start && year < parsedQuery.hard_filters.year_start) {
        continue;
      }

      if (parsedQuery.hard_filters.year_end && year > parsedQuery.hard_filters.year_end) {
        continue;
      }

      reasons.push(
        `matched year range ${parsedQuery.hard_filters.year_start ?? year}-${parsedQuery.hard_filters.year_end ?? year}`,
      );
    }

    const softScore = scoreSoftTags(candidate, parsedQuery);
    reasons.push(...softScore.reasons);

    const finalScore =
      softScore.score + (hasHardFilters || parsedQuery.soft_tags.length === 0 ? 1 : 0);

    if (finalScore <= 0) {
      continue;
    }

    results.push({
      trackId: candidate.id,
      spotifyUri: candidate.spotifyUri,
      title: candidate.title,
      artists: candidate.artists,
      album: candidate.album,
      year: candidate.year,
      score: finalScore,
      reasons,
    });
  }

  return results
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      if ((right.year ?? 0) !== (left.year ?? 0)) {
        return (right.year ?? 0) - (left.year ?? 0);
      }

      return left.title.localeCompare(right.title);
    })
    .slice(0, parsedQuery.max_results);
}
