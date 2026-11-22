// src/components/requests/Requests.tsx
import React, { useState, useEffect } from "react";
import AddFriendModal from "../modal/AddFriendModal";
import { Sidebar } from "../common/Sidebar";
import { useFriends } from "../../contexts/FriendsContext";


export default function Requests({ sidebarOpen }: { sidebarOpen: boolean }) {
  const {
    incomingRequests,
    outgoingRequests,
    acceptRequest,
    declineRequest,
    cancelRequest,
    refreshRequests
  } = useFriends();
  const [activeTab, setActiveTab] = useState<'incoming' | 'outgoing'>('incoming');
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(sidebarOpen);

  const sidebarItems = [
    { icon: "bx-home", label: "Главная", path: "/" },
    { icon: "bx-message-detail", label: "Диалоги", path: "/dialogs" },
    { icon: "bx-user-plus", label: "Запросы", path: "/requests", badge: incomingRequests.length }
  ];

  // Sync sidebar state with prop
  useEffect(() => {
    setIsSidebarOpen(sidebarOpen);
  }, [sidebarOpen]);


  const handleAcceptRequest = async (id: number) => {
    try {
      await acceptRequest(id);
    } catch (error) {
      console.error('Failed to accept request:', error);
    }
  };

  const handleDeclineRequest = async (id: number) => {
    try {
      await declineRequest(id);
    } catch (error) {
      console.error('Failed to decline request:', error);
    }
  };

  const handleCancelRequest = async (id: number) => {
    try {
      await cancelRequest(id);
    } catch (error) {
      console.error('Failed to cancel request:', error);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0b0c] text-white flex flex-col">
      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          items={sidebarItems}
          isOpen={isSidebarOpen}
          onClose={() => {
            setIsSidebarOpen(false);
            window.dispatchEvent(new CustomEvent('closeSidebar'));
          }}
          currentPath="/requests"
        />

        {/* Main content */}
        <main className="flex-1 overflow-auto">
          {/* Header */}
          <div className=" border-b border-[#2D2D2D] px-6 py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold">Запросы в друзья</h1>
                <p className="text-[#b9bbbe] mt-1">Управляйте своими запросами</p>
              </div>
              <div>
                <button
                  onClick={() => setShowAddFriendModal(true)}
                  className="px-4 py-4 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-lg text-sm transition-colors"
                >
                  Отправить запрос
                </button>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className=" border-b border-[#2D2D2D] px-6">
            <div className="flex gap-8">
              <button
                onClick={() => setActiveTab('incoming')}
                className={`px-4 py-4 text-sm font-medium transition-colors relative ${
                  activeTab === 'incoming'
                    ? 'text-white'
                    : 'text-[#b9bbbe] hover:text-white'
                }`}
              >
                <i className="bx bx-bell mr-2"></i>
                Входящие ({incomingRequests.length})
                {activeTab === 'incoming' && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#5865f2]"></div>
                )}
              </button>
              <button
                onClick={() => setActiveTab('outgoing')}
                className={`px-4 py-4 text-sm font-medium transition-colors relative ${
                  activeTab === 'outgoing'
                    ? 'text-white'
                    : 'text-[#b9bbbe] hover:text-white'
                }`}
              >
                <i className="bx bx-send mr-2"></i>
                Исходящие ({outgoingRequests.length})
                {activeTab === 'outgoing' && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#5865f2]"></div>
                )}
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 border-b  border-[#2D2D2D] ">
            {activeTab === 'incoming' && (
              <div className="max-w-2xl mx-auto">
                {incomingRequests.length > 0 ? (
                  <div className="space-y-4">
                    {incomingRequests.map((request) => (
                      <div key={request.id} className="border-[#2D2D2D] bg-[#0e0e11] border-b border-t rounded-lg p-4 hover:border-[#5865f2]/30 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-[#7113cf] rounded-full flex items-center justify-center font-bold">
                            {request.username.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold">{request.username}</h3>
                            <p className="text-sm text-[#b9bbbe]">
                              Запрос отправлен {request.sentAt}
                              {request.mutualFriends && (
                                <span className="ml-2">• {request.mutualFriends} общих друзей</span>
                              )}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleAcceptRequest(request.id)}
                              className="px-4 py-2 bg-[#5865f2] hover:bg-[#4752c4] text-white rounded-lg text-sm transition-colors"
                            >
                              Принять
                            </button>
                            <button
                              onClick={() => handleDeclineRequest(request.id)}
                              className="px-4 py-2 bg-[#2f3136] hover:bg-[#40444b] text-[#b9bbbe] rounded-lg text-sm transition-colors"
                            >
                              Отклонить
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-[#7113cf] rounded-full flex items-center justify-center mx-auto mb-4">
                      <i className="bx bx-bell text-2xl text-white"></i>
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Входящих запросов нет</h3>
                    <p className="text-[#b9bbbe]">Когда кто-то отправит вам запрос в друзья, он появится здесь</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'outgoing' && (
              <div className="max-w-2xl mx-auto">
                {outgoingRequests.length > 0 ? (
                  <div className="space-y-4">
                    {outgoingRequests.map((request) => (
                      <div key={request.id} className="border-[#2D2D2D] bg-[#0e0e11] border-t border-b rounded-lg p-4 hover:border-[#5865f2]/30 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-[#7113cf] rounded-full flex items-center justify-center font-bold">
                            {request.username.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold">{request.username}</h3>
                            <p className="text-sm text-[#b9bbbe]">
                              Запрос отправлен {request.sentAt}
                            </p>
                          </div>
                          <button
                            onClick={() => handleCancelRequest(request.id)}
                            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm transition-colors"
                          >
                            Отменить
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-[#7113cf] rounded-full flex items-center justify-center mx-auto mb-4">
                      <i className="bx bx-send text-2xl text-white"></i>
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Исходящих запросов нет</h3>
                    <p className="text-[#b9bbbe]">Отправьте кому-то запрос в друзья, и он появится здесь</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      <AddFriendModal
        isOpen={showAddFriendModal}
        onClose={() => setShowAddFriendModal(false)}
        onFriendAdded={refreshRequests}
      />
    </div>
  );
}