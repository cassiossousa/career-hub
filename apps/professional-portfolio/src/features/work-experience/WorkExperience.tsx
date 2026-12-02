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

  const roles = sortRolesByStart(
    mapSiteExperienceToRoles(document, messages, locale),
  );

  return <WorkExperienceList roles={roles} t={messages} />;
}
