/** How much protection a variable gets (SPEC §5.5 and §5.6). */
export enum VariableKind {
  Normal = 'normal',
  Secret = 'secret',
  Protected = 'protected',
}
