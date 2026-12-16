import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import { IconButton } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { useSetJobFavorite } from '../../services/api/jobAnnotations';
import type { Job } from '../../services/types/job';

export function JobFavoriteButton({ job }: { job: Job }) {
  const { messages } = useTranslation();
  const favoriteMutation = useSetJobFavorite();
  const favorite = job.isFavorite === true;
  const label = favorite
    ? messages.jobs.removeFavorite
    : messages.jobs.addFavorite;
  return (
    <IconButton
      size="small"
      aria-label={label}
      aria-pressed={favorite}
      disabled={favoriteMutation.isPending}
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        favoriteMutation.mutate({ id: job.id, favorite: !favorite });
      }}
      data-agent-id="button-favorite"
      sx={{ alignSelf: 'center' }}
    >
      {favorite ? (
        <StarIcon color="warning" fontSize="small" />
      ) : (
        <StarBorderIcon fontSize="small" />
      )}
    </IconButton>
  );
}
