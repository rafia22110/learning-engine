import type { AgeProfile, ResearchBoardPayload, ResearchChannel } from '../types/research';
import type { UiLocale } from './i18n';
import {
  buildCuratedPracticeChannel,
  buildCuratedReadChannel,
  buildCuratedVideoChannel,
} from './curatedSources';

/**
 * Clean bilingual starter board shown before the visitor initiates their first learning session.
 * All 6 channels adapt automatically to both active ageProfile and language.
 */
export function buildStarterBoardPayload(
  ageProfile: AgeProfile,
  locale: UiLocale
): ResearchBoardPayload {
  if (locale === 'he') {
    const conceptATitle = 'אספלט וקרינה';
    const conceptBTitle = 'תנועת אוויר (אוורור)';

    const channelsA: [ResearchChannel, ResearchChannel, ResearchChannel] = [
      {
        type: 'read',
        ...buildCuratedReadChannel(
          conceptATitle,
          ageProfile,
          'earth_space',
          'he',
          ageProfile === 'elementary'
            ? 'למה צבע כהה מתחמם מהר יותר בשמש'
            : ageProfile === 'teen'
              ? 'אלבדו, חומרים וקרינת שמש'
              : 'מקדם אלבדו ומאזן קרינה עירוני'
        ),
      },
      {
        type: 'video',
        ...buildCuratedVideoChannel(
          conceptATitle,
          ageProfile,
          'earth_space',
          'he',
          ageProfile === 'elementary'
            ? 'ניסוי צבעים כהים מול בהירים בשמש'
            : ageProfile === 'teen'
              ? 'צבעים כהים מול משטחים טבעיים'
              : 'הרצאה על קרינה תרמית ומשטחי בטון'
        ),
      },
      {
        type: 'practice',
        title:
          ageProfile === 'elementary'
            ? 'משחק (התנסות)'
            : ageProfile === 'teen'
              ? 'סימולציה (התנסות)'
              : 'מחקר אקדמי',
        url:
          ageProfile === 'teen'
            ? 'https://phet.colorado.edu/he/simulations/energy-forms-and-changes'
            : buildCuratedPracticeChannel(conceptATitle, ageProfile, 'physics', 'he').url,
        desc:
          ageProfile === 'elementary'
            ? 'אתגר צבעים חמים בשמש'
            : ageProfile === 'teen'
              ? 'השוואת טמפרטורת כביש מול דשא'
              : 'מאזן אנרגיה תרמי עירוני',
      },
    ];

    const channelsB: [ResearchChannel, ResearchChannel, ResearchChannel] = [
      {
        type: 'read',
        ...buildCuratedReadChannel(
          conceptBTitle,
          ageProfile,
          'earth_space',
          'he',
          ageProfile === 'elementary'
            ? 'איך הרוח מקררת ואיך בניינים עוצרים אותה'
            : ageProfile === 'teen'
              ? 'מסדרונות רוח ואי חום עירוני'
              : 'תכנון עירוני, מסדרונות רוח ואי חום'
        ),
      },
      {
        type: 'video',
        ...buildCuratedVideoChannel(
          conceptBTitle,
          ageProfile,
          'earth_space',
          'he',
          ageProfile === 'elementary'
            ? 'איך רוח זורמת סביב בניינים ועצים'
            : ageProfile === 'teen'
              ? 'זרימת אוויר בין בניינים גבוהים'
              : 'דינמיקת זרימת אוויר ומיקרו-אקלים עירוני'
        ),
      },
      {
        type: 'practice',
        title:
          ageProfile === 'elementary'
            ? 'משחק (התנסות)'
            : ageProfile === 'teen'
              ? 'סימולציה (התנסות)'
              : 'מחקר אקדמי',
        url:
          ageProfile === 'teen'
            ? 'https://earth.nullschool.net/'
            : buildCuratedPracticeChannel(conceptBTitle, ageProfile, 'physics', 'he').url,
        desc:
          ageProfile === 'elementary'
            ? 'מסלול רוח בין קוביות בנייה'
            : ageProfile === 'teen'
              ? 'מפת חום ורוח אינטראקטיבית'
              : 'דינמיקת זרימה במטרופולין (CFD)',
      },
    ];

    return {
      conceptA: {
        title: conceptATitle,
        tag: 'מרכיב פיזיקלי / סביבתי',
        channels: channelsA,
      },
      conceptB: {
        title: conceptBTitle,
        tag: 'מרכיב מערכתי / תנועתי',
        channels: channelsB,
      },
    };
  }

  // English Default Starter Board
  const conceptATitle = 'Surface Albedo & Radiation';
  const conceptBTitle = 'Airflow & Ventilation';

  const channelsA: [ResearchChannel, ResearchChannel, ResearchChannel] = [
    {
      type: 'read',
      ...buildCuratedReadChannel(
        conceptATitle,
        ageProfile,
        'earth_space',
        'en',
        ageProfile === 'elementary'
          ? 'Dark vs. light colors in sunlight'
          : ageProfile === 'teen'
            ? 'Albedo, materials, and solar radiation'
            : 'Surface albedo and urban radiative balance'
      ),
    },
    {
      type: 'video',
      ...buildCuratedVideoChannel(
        conceptATitle,
        ageProfile,
        'earth_space',
        'en',
        ageProfile === 'elementary'
          ? 'Sunlight heat experiment with dark surfaces'
          : ageProfile === 'teen'
            ? 'Dark asphalt vs. natural vegetation'
            : 'Thermal radiation and surface emissivity'
      ),
    },
    {
      type: 'practice',
      title:
        ageProfile === 'elementary'
          ? 'Game (Hands-On)'
          : ageProfile === 'teen'
            ? 'Simulation (PhET Lab)'
            : 'Academic Research',
      url:
        ageProfile === 'teen'
          ? 'https://phet.colorado.edu/en/simulations/energy-forms-and-changes'
          : buildCuratedPracticeChannel(conceptATitle, ageProfile, 'physics', 'en').url,
      desc:
        ageProfile === 'elementary'
          ? 'Warm vs. cool surface challenge'
          : ageProfile === 'teen'
            ? 'Compare road vs. grass thermal energy'
            : 'Urban surface energy balance studies',
    },
  ];

  const channelsB: [ResearchChannel, ResearchChannel, ResearchChannel] = [
    {
      type: 'read',
      ...buildCuratedReadChannel(
        conceptBTitle,
        ageProfile,
        'earth_space',
        'en',
        ageProfile === 'elementary'
          ? 'How wind moves around tall buildings'
          : ageProfile === 'teen'
            ? 'Wind corridors and urban microclimates'
            : 'Urban canyon aerodynamics and ventilation'
      ),
    },
    {
      type: 'video',
      ...buildCuratedVideoChannel(
        conceptBTitle,
        ageProfile,
        'earth_space',
        'en',
        ageProfile === 'elementary'
          ? 'Moving air and cooling breezes explained'
          : ageProfile === 'teen'
            ? 'Airflow dynamics between skyscrapers'
            : 'Boundary-layer fluid dynamics in cities'
      ),
    },
    {
      type: 'practice',
      title:
        ageProfile === 'elementary'
          ? 'Game (Hands-On)'
          : ageProfile === 'teen'
            ? 'Simulation (Live Wind Map)'
            : 'Academic Research',
      url:
        ageProfile === 'teen'
          ? 'https://earth.nullschool.net/'
          : buildCuratedPracticeChannel(conceptBTitle, ageProfile, 'physics', 'en').url,
      desc:
        ageProfile === 'elementary'
          ? 'Wind path discovery activity'
          : ageProfile === 'teen'
            ? 'Interactive global wind & heat visualizer'
            : 'Computational fluid dynamics (CFD) papers',
    },
  ];

  return {
    conceptA: {
      title: conceptATitle,
      tag: 'Physical / Environmental Factor',
      channels: channelsA,
    },
    conceptB: {
      title: conceptBTitle,
      tag: 'Systemic / Dynamic Factor',
      channels: channelsB,
    },
  };
}
