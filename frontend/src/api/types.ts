/** Short names for the generated API types. A backend change that the
 * frontend doesn't match fails the type check. */
import type { components } from './schema';

type Schemas = components['schemas'];

export type Meta = Schemas['Meta'];
export type StageInfo = Schemas['Stage'];
export type Option = Schemas['Option'];
export type Ref = Schemas['Ref'];
export type DeleteImpact = Schemas['DeleteImpact'];
export type Deal = Schemas['Deal'];
export type DealCreate = Schemas['DealCreate'];
export type DealUpdate = Schemas['DealUpdate'];
export type DealMove = Schemas['DealMove'];
export type OrganizationRow = Schemas['OrganizationRow'];
export type Organization = Schemas['Organization'];
export type OrganizationCreate = Schemas['OrganizationCreate'];
export type OrganizationUpdate = Schemas['OrganizationUpdate'];
export type ContactRow = Schemas['ContactRow'];
export type ContactSummary = Schemas['ContactSummary'];
export type Contact = Schemas['Contact'];
export type ContactCreate = Schemas['ContactCreate'];
export type ContactUpdate = Schemas['ContactUpdate'];
export type Activity = Schemas['Activity'];
export type ActivityCreate = Schemas['ActivityCreate'];
export type ActivityUpdate = Schemas['ActivityUpdate'];
export type TimelineEntry = Schemas['TimelineEntry'];
export type TimelinePage = Schemas['TimelinePage'];
export type FollowUps = Schemas['FollowUps'];
export type FollowUpGroup = Schemas['FollowUpGroup'];
export type Pipeline = Schemas['Pipeline'];
export type PipelineColumn = Schemas['PipelineColumn'];
export type ColumnTotals = Schemas['ColumnTotals'];
export type Dashboard = Schemas['Dashboard'];
export type MonthPoint = Schemas['MonthPoint'];
export type Figure = Schemas['Figure'];
export type Tiles = Schemas['Tiles'];
export type StageFigure = Schemas['StageFigure'];
export type FunnelStep = Schemas['FunnelStep'];
export type ContactOption = Schemas['ContactOption'];
export type DealOption = Schemas['DealOption'];

export type StageKey = Deal['stage'];
export type StatusKey = ContactRow['status'];
export type ActivityType = Activity['type'] & string;

export type Page<T> = { items: T[]; total: number; page: number; page_size: number };
