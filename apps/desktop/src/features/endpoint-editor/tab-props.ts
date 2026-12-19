import type { EndpointRecord } from '../../data/local/records';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';

export interface EndpointTabProps {
  endpoint: EndpointRecord;
  onChange: (endpoint: EndpointRecord) => void;
  variableInfo: VariableInfoProvider;
}
