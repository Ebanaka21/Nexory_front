/**
 * useDialogCall — thin wrapper over CallContext for use inside MessageDialog.
 *
 * All call logic lives in CallContext (global, survives page navigation).
 * This hook binds the current conversation/friend to handleStartCall so
 * MessageDialog doesn't need to know about CallContext directly.
 *
 * The `subscribe` parameter is accepted for backwards compatibility
 * but is no longer used — CallContext subscribes to call events globally.
 */

import { useCallback } from 'react';
import type { Conversation } from '../../../api/conversations';
import type { Friend } from '../../../contexts/FriendsContext';
import { useCallContext } from '../../../contexts/CallContext';

interface UseDialogCallParams {
  conversation: Conversation | null;
  friend: Friend | null;
  /** @deprecated CallContext subscribes internally — this param is ignored. */
  subscribe?: unknown;
}

export function useDialogCall({ conversation, friend }: UseDialogCallParams) {
  const ctx = useCallContext();

  // Bind current conversation + friend to the start-call action.
  const handleStartCall = useCallback(async () => {
    if (!conversation || !friend) return;
    await ctx.handleStartCall(conversation, {
      id: friend.id,
      username: friend.username,
      avatar: friend.avatar,
    });
  }, [ctx, conversation, friend]);

  return {
    activeCall: ctx.activeCall,
    incomingCall: ctx.incomingCall,
    isCallMinimized: ctx.isCallMinimized,
    setCallMinimized: ctx.setCallMinimized,
    handleAcceptIncoming: ctx.handleAcceptIncoming,
    handleDeclineIncoming: ctx.handleDeclineIncoming,
    handleEndActiveCall: ctx.handleEndActiveCall,
    handleStartCall,
  };
}
