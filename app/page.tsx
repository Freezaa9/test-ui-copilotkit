"use client";

import { CopilotSidebar, type UserMessageProps, type AssistantMessageProps, useChatContext, Markdown, type WindowProps, type ButtonProps, type HeaderProps, type InputProps } from "@copilotkit/react-ui";
import { CopilotKit, useCopilotAction, useCoAgentStateRender, useRenderToolCall } from "@copilotkit/react-core";
import { useState } from "react";
import { SparklesIcon, BookOpenIcon, WrenchScrewdriverIcon, CheckCircleIcon } from "@heroicons/react/24/outline";

// --- Custom Components ---

const CustomUserMessage = (props: UserMessageProps) => {
  const wrapperStyles = "flex items-center gap-2 justify-end mb-4";
  const messageStyles = "bg-blue-500 text-white py-2 px-4 rounded-xl break-words flex-shrink-0 max-w-[80%]";
  const avatarStyles = "bg-blue-500 shadow-sm min-h-10 min-w-10 rounded-full text-white flex items-center justify-center";

  return (
    <div className={wrapperStyles}>
      <div className={messageStyles}>{props.message?.content}</div>
      <div className={avatarStyles}>U</div>
    </div>
  );
};

const CustomAssistantMessage = (props: AssistantMessageProps) => {
  const { icons } = useChatContext();
  const { message, isLoading, subComponent } = props;

  const avatarStyles = "bg-zinc-400 border-zinc-500 shadow-lg min-h-10 min-w-10 rounded-full text-white flex items-center justify-center";
  const messageStyles = "px-4 rounded-xl pt-2 bg-gray-100 dark:bg-zinc-800 text-black dark:text-white";

  const avatar = <div className={avatarStyles}><SparklesIcon className="h-6 w-6" /></div>;

  return (
    <div className="py-2">
      <div className="flex items-start gap-2">
        {!subComponent && avatar}
        <div className={messageStyles}>
          {message && <Markdown content={message.content || ""} /> }
          {isLoading && icons.spinnerIcon}
        </div>
      </div>
      <div className="my-2 pl-12">{subComponent}</div>
    </div>
  );
};

const CustomWindow = ({ children }: WindowProps) => {
  const { open, setOpen } = useChatContext();
  if (!open) return null;
  
  return (
    <div 
      className="fixed inset-y-0 right-0 w-full md:w-[450px] bg-white dark:bg-zinc-900 shadow-2xl border-l border-zinc-200 dark:border-zinc-800 transform transition-transform duration-300 ease-in-out z-50"
      onClick={e => e.stopPropagation()}
    >
      <div className="flex flex-col h-full">
        {children}
      </div>
    </div>
  );
};

const CustomButton = ({}: ButtonProps) => {
  const { open, setOpen } = useChatContext();
  
  return (
    <button
      onClick={() => setOpen(!open)}
      className="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-lg transition-all duration-200 hover:scale-105 z-40 flex items-center gap-2"
      aria-label={open ? "Close Chat" : "Open Chat"}
    >
      {!open && <SparklesIcon className="w-6 h-6" />}
      <span className="font-medium">{open ? "Close Assistant" : "Ask AI"}</span>
    </button>
  );
};

const CustomHeader = ({}: HeaderProps) => {
  const { setOpen, icons, labels } = useChatContext();
  
  return (
    <div className="flex justify-between items-center p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
      <div className="flex items-center gap-3">
        <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg text-blue-600 dark:text-blue-400">
          <BookOpenIcon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-bold text-zinc-900 dark:text-white text-sm">{labels.title}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Online</p>
        </div>
      </div>
      <button 
        onClick={() => setOpen(false)} 
        className="p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-lg transition-colors"
        aria-label="Close"
      >
        {icons.headerCloseIcon}
      </button>
    </div>
  );
};

const CustomInput = ({ inProgress, onSend, isVisible }: InputProps) => {
  const handleSubmit = (value: string) => {
    if (value.trim()) onSend(value);
  };

  return (
    <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
      <div className="relative flex items-center gap-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl p-2 border border-transparent focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all">
        <input 
          disabled={inProgress}
          type="text" 
          placeholder="Ask your question here..." 
          className="flex-1 bg-transparent border-none focus:outline-none px-2 text-zinc-900 dark:text-white placeholder-zinc-500"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleSubmit(e.currentTarget.value);
              e.currentTarget.value = '';
            }
          }}
        />
        <button 
          disabled={inProgress}
          className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-zinc-400 disabled:cursor-not-allowed transition-colors"
          onClick={(e) => {
            const input = e.currentTarget.previousElementSibling as HTMLInputElement;
            handleSubmit(input.value);
            input.value = '';
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.89 28.89 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
          </svg>
        </button>
      </div>
      <p className="text-xs text-zinc-400 text-center mt-2">Powered by CopilotKit</p>
    </div>
  );
};

// --- Main Page Component ---

export default function Home() {
  // Define a catch-all tool renderer to visualize what the agent is doing
  // We use the '*' wildcard to match all tool calls that haven't been explicitly handled
  useCopilotAction({
    name: "*",
    render: ({ status, args, name, result }: { status: string, args: any, name: string, result: any }) => {
       return (
         <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden my-2 text-sm font-mono shadow-sm">
           {/* Header */}
           <div className="bg-zinc-100 dark:bg-zinc-800 px-3 py-2 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-700">
              <div className="flex items-center gap-2">
                <WrenchScrewdriverIcon className="w-4 h-4 text-zinc-500" />
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">{name}</span>
              </div>
              <span className={`text-[10px] uppercase px-1.5 py-0.5 rounded font-bold ${
                status === 'inProgress' ? 'bg-blue-100 text-blue-700' : 
                status === 'complete' ? 'bg-green-100 text-green-700' : 'bg-zinc-200'
              }`}>
                {status}
              </span>
           </div>

           {/* Args Section */}
           <div className="p-3 bg-zinc-50/50 dark:bg-zinc-900/50">
              <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Arguments</p>
              <div className="text-zinc-800 dark:text-zinc-300 overflow-x-auto">
                <pre className="whitespace-pre-wrap break-words">{JSON.stringify(args, null, 2)}</pre>
              </div>
           </div>

           {/* Result Section (only when complete) */}
           {status === 'complete' && result && (
             <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black">
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircleIcon className="w-4 h-4 text-green-500" />
                  <p className="text-[10px] text-zinc-500 uppercase tracking-wider">Result</p>
                </div>
                <div className="text-zinc-600 dark:text-zinc-400 overflow-x-auto">
                   <pre className="whitespace-pre-wrap break-words">{typeof result === 'string' ? result : JSON.stringify(result, null, 2)}</pre>
                </div>
             </div>
           )}
         </div>
       )
    }
  });

  return (
    <div className="relative min-h-screen bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50">
      <div className="flex flex-col items-center justify-center p-24 text-center">
        <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
          CopilotKit Agent MVP
        </h1>
        <p className="text-xl max-w-2xl text-zinc-600 dark:text-zinc-400 mb-8">
          This example demonstrates full UI customization including tool execution details.
          <br />
          <span className="text-sm mt-2 block">
            Click the "Ask AI" button below to see the custom chat interface.
          </span>
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl text-left">
          <div className="p-6 bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm">
            <h3 className="font-semibold mb-2 flex items-center gap-2">
              <span className="p-1 bg-blue-100 dark:bg-blue-900/30 rounded text-blue-600">🎨</span> 
              Custom Styles
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Every part of the chat UI has been customized with Tailwind CSS, replacing the default styles completely.
            </p>
          </div>
          <div className="p-6 bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm">
             <h3 className="font-semibold mb-2 flex items-center gap-2">
              <span className="p-1 bg-emerald-100 dark:bg-emerald-900/30 rounded text-emerald-600">⚡️</span> 
              Generative UI
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Now displaying detailed execution logs for every tool call (e.g., get_current_time) right in the chat.
            </p>
          </div>
          <div className="p-6 bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm">
             <h3 className="font-semibold mb-2 flex items-center gap-2">
              <span className="p-1 bg-purple-100 dark:bg-purple-900/30 rounded text-purple-600">🧩</span> 
              Modular
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              We've swapped out Header, Input, Window, and Message components with our own React components.
            </p>
          </div>
        </div>
      </div>

      {/* 
        We are using CopilotSidebar but passing our custom sub-components
        to override every part of the default UI.
      */}
      <CopilotSidebar
        defaultOpen={false}
        labels={{
          title: "Agent Assistant",
          initial: "Hi! I'm a fully customized agent. How can I help you today?",
        }}
        UserMessage={CustomUserMessage}
        AssistantMessage={CustomAssistantMessage}
        Window={CustomWindow}
        Button={CustomButton}
        Header={CustomHeader}
        Input={CustomInput}
      />
    </div>
  );
}
