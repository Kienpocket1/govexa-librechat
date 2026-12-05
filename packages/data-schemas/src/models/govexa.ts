import type { Model, Schema } from 'mongoose';
import type {
  IGovexaTask,
  IGovexaThread,
  IGovexaMessage,
  IGovexaRecurring,
  IGovexaNotification,
} from '~/types';
import {
  govexaTaskSchema,
  govexaThreadSchema,
  govexaMessageSchema,
  govexaRecurringSchema,
  govexaNotificationSchema,
} from '~/schema/govexa';
import { applyTenantIsolation } from '~/models/plugins/tenantIsolation';

function make<T>(mongoose: typeof import('mongoose'), name: string, schema: Schema<T>): Model<T> {
  applyTenantIsolation(schema);
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}

export interface GovexaModels {
  GovexaTask: Model<IGovexaTask>;
  GovexaRecurring: Model<IGovexaRecurring>;
  GovexaThread: Model<IGovexaThread>;
  GovexaMessage: Model<IGovexaMessage>;
  GovexaNotification: Model<IGovexaNotification>;
}

/** GOVEXA: các model của mục Phối hợp, Định kỳ, Trao đổi, Thông báo. */
export function createGovexaModels(mongoose: typeof import('mongoose')): GovexaModels {
  return {
    GovexaTask: make<IGovexaTask>(mongoose, 'GovexaTask', govexaTaskSchema),
    GovexaRecurring: make<IGovexaRecurring>(mongoose, 'GovexaRecurring', govexaRecurringSchema),
    GovexaThread: make<IGovexaThread>(mongoose, 'GovexaThread', govexaThreadSchema),
    GovexaMessage: make<IGovexaMessage>(mongoose, 'GovexaMessage', govexaMessageSchema),
    GovexaNotification: make<IGovexaNotification>(
      mongoose,
      'GovexaNotification',
      govexaNotificationSchema,
    ),
  };
}
