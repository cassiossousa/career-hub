import { ContentUnavailable } from '../../components/ContentUnavailable';
import { useTranslation } from '../../i18n/Provider';
import { usePortfolioSiteData } from '../../services/portfolio/siteData';
import {
  mapSiteExperienceToRoles,
  sortRolesByStart,
} from '../../services/portfolio/siteMappers';
import { WorkExperienceList } from './WorkExperienceList';

export default function WorkExperience() {
  const { locale, messages } = useTranslation();
  const { document } = usePortfolioSiteData(locale);

  if (document === null) {
    return <ContentUnavailable message={messages.errors.contentUnavailable} />;
  }

  const roles = sortRolesByStart(
    mapSiteExperienceToRoles(document, messages, locale),
  );

  return <WorkExperienceList roles={roles} t={messages} />;
}
