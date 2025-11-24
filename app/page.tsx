"use client";

import { CopilotChat, type UserMessageProps, type AssistantMessageProps, useChatContext, Markdown, type InputProps } from "@copilotkit/react-ui";
import { CopilotKit, useCopilotAction, useCoAgentStateRender, useRenderToolCall } from "@copilotkit/react-core";
import { useMemo, useState, useEffect, useRef } from "react";
import { SparklesIcon, BookOpenIcon, WrenchScrewdriverIcon, CheckCircleIcon, ChevronDownIcon, ClipboardIcon, ExclamationTriangleIcon, CodeBracketIcon, ChatBubbleLeftEllipsisIcon } from "@heroicons/react/24/outline";

// --- Custom Components ---

type DebugEvent = {
  type?: string;
  stepName?: string;
  threadId?: string;
  runId?: string;
  rawEvent?: any;
  message?: string;
  code?: string;
  toolCallId?: string;
  toolCallName?: string;
  delta?: string;
  content?: string;
  role?: string;
  [key: string]: any;
};

function extractDebugEventsFromContent(content: string): { cleanContent: string; events: DebugEvent[] } {
  const lines = content.split("\n");
  const events: DebugEvent[] = [];
  const keptLines: string[] = [];
  let reconstructedText = "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("data:")) {
      const jsonStr = trimmed.replace(/^data:\s*/, "");
      try {
        const obj = JSON.parse(jsonStr);
        events.push(obj);
        if (obj.type === "TEXT_MESSAGE_CONTENT" && obj.delta) {
          reconstructedText += obj.delta;
        }
      } catch {
        // Ignore incomplete JSON lines during streaming
      }
    } else {
      if (line !== "") keptLines.push(line);
    }
  }

  // If we successfully reconstructed text from events, use it. 
  // Otherwise fallback to keptLines (standard content). 
  // We append keptLines just in case there's mixed content, though unlikely with this protocol.
  const cleanContent = reconstructedText || keptLines.join("\n").trim();

  return {
    cleanContent,
    events,
  };
}

function getEventSummary(e: DebugEvent): { title: string; subtitle?: string; badge?: string; icon?: any; color?: string } {
  // Run Lifecycle
  if (e.type === "RUN_STARTED") {
    return { title: "Run Started", subtitle: `thread ${e.threadId} • run ${e.runId}`, badge: "RUN", color: "bg-blue-100 text-blue-800" };
  }
  if (e.type === "RUN_FINISHED") {
    return { title: "Run Finished", subtitle: `thread ${e.threadId} • run ${e.runId}`, badge: "RUN", color: "bg-blue-100 text-blue-800" };
  }
  if (e.type === "RUN_ERROR") {
    return { title: "Run Error", subtitle: e.code, badge: "ERR", icon: ExclamationTriangleIcon, color: "bg-red-100 text-red-800" };
  }

  // Steps
  if (e.type === "STEP_STARTED") {
    return { title: `Step: ${e.stepName || "unknown"}`, badge: "STEP", color: "bg-purple-100 text-purple-800" };
  }
  if (e.type === "STEP_FINISHED") {
    return { title: `Step Finished: ${e.stepName || "unknown"}`, badge: "STEP", color: "bg-purple-100 text-purple-800" };
  }

  // Tool Calls
  if (e.type === "TOOL_CALL_START") {
    return { title: `Tool Call: ${e.toolCallName}`, subtitle: e.toolCallId, badge: "TOOL", icon: CodeBracketIcon, color: "bg-amber-100 text-amber-800" };
  }
  if (e.type === "TOOL_CALL_ARGS") {
    return { title: "Tool Args", subtitle: `delta: ${e.delta}`, badge: "TOOL", color: "bg-amber-50 text-amber-600" };
  }
  if (e.type === "TOOL_CALL_END") {
    return { title: "Tool Call End", subtitle: e.toolCallId, badge: "TOOL", color: "bg-amber-100 text-amber-800" };
  }
  if (e.type === "TOOL_CALL_RESULT") {
    return { title: "Tool Result", subtitle: e.toolCallId, badge: "TOOL", icon: CheckCircleIcon, color: "bg-green-100 text-green-800" };
  }

  // Text Streaming
  if (e.type === "TEXT_MESSAGE_START") {
    return { title: "Text Start", subtitle: `role: ${e.role}`, badge: "MSG", icon: ChatBubbleLeftEllipsisIcon, color: "bg-zinc-100 text-zinc-600" };
  }
  if (e.type === "TEXT_MESSAGE_CONTENT") {
    return { title: "Text Delta", subtitle: e.delta, badge: "MSG", color: "bg-zinc-50 text-zinc-400" };
  }
  if (e.type === "TEXT_MESSAGE_END") {
    return { title: "Text End", badge: "MSG", color: "bg-zinc-100 text-zinc-600" };
  }

  // LangGraph Raw Events
  if (e.type === "RAW" && e.event) {
    const name = e.event?.name ? ` • ${e.event.name}` : "";
    const evName = e.event?.event || "raw";
    return { title: `LangGraph ${evName}${name}`, subtitle: e.event?.metadata?.langgraph_node, badge: "RAW", color: "bg-indigo-50 text-indigo-600" };
  }

  // Snapshots
  if (e.type === "STATE_SNAPSHOT") {
    return { title: "State Snapshot", badge: "STATE", color: "bg-teal-50 text-teal-600" };
  }
  if (e.type === "MESSAGES_SNAPSHOT") {
    return { title: "Messages Snapshot", badge: "STATE", color: "bg-teal-50 text-teal-600" };
  }

  return { title: e.type || "Event", badge: "EVT", color: "bg-gray-100 text-gray-600" };
}

const DebugDetailsPanel = ({ events, isStreaming }: { events: DebugEvent[], isStreaming?: boolean }) => {
  const [open, setOpen] = useState<boolean>(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new events arrive if open
  useEffect(() => {
    if (open && isStreaming && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [events.length, open, isStreaming]);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(events, null, 2));
    } catch {
      // no-op
    }
  };

  return (
    <div className="mt-4 font-sans">
      <button
        className="w-full flex items-center justify-between px-3 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-xs hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors border border-zinc-200 dark:border-zinc-700"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="debug-details"
      >
        <div className="flex items-center gap-2">
          <WrenchScrewdriverIcon className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span className="font-semibold text-zinc-700 dark:text-zinc-200">Dev Console</span>
          <span className="bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-[10px] px-1.5 py-0.5 rounded-full font-mono">
            {events.length}
          </span>
          {isStreaming && (
            <span className="flex items-center gap-1 text-[10px] text-green-600 dark:text-green-400">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              Streaming...
            </span>
          )}
        </div>
        <ChevronDownIcon className={`w-3.5 h-3.5 text-zinc-400 transform transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      
      {open && (
        <div id="debug-details" className="mt-2 border border-zinc-200 dark:border-zinc-700 rounded-lg overflow-hidden shadow-sm bg-white dark:bg-zinc-950">
          <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Event Log</span>
            <button
              className="flex items-center gap-1 text-[10px] px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 hover:bg-white dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors"
              onClick={copyAll}
            >
              <ClipboardIcon className="w-3 h-3" />
              JSON
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto bg-zinc-50 dark:bg-black p-1">
            <ul className="space-y-0.5">
              {events.map((e, idx) => {
                const { title, subtitle, badge, icon: Icon, color } = getEventSummary(e);
                return (
                  <li key={idx} className="group flex items-start gap-2 p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded transition-colors">
                    <span className={`flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded border border-black/5 dark:border-white/5 min-w-[36px] text-center ${color}`}>
                      {badge}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {Icon && <Icon className="w-3 h-3 text-zinc-500" />}
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">{title}</span>
                      </div>
                      {subtitle && <div className="text-[10px] text-zinc-500 dark:text-zinc-500 font-mono mt-0.5 truncate">{subtitle}</div>}
                      
                      {/* Collapsible JSON Payload */}
                      <details className="mt-1">
                        <summary className="text-[9px] text-zinc-400 hover:text-blue-500 cursor-pointer select-none flex items-center gap-1 w-fit">
                          <span>▶</span> payload
                        </summary>
                        <pre className="mt-1 text-[9px] leading-tight font-mono bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded p-2 overflow-x-auto whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">
                          {JSON.stringify(e, null, 2)}
                        </pre>
                      </details>
                    </div>
                  </li>
                );
              })}
              <div ref={bottomRef} />
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

const CustomUserMessage = (props: UserMessageProps) => {
  const wrapperStyles = "flex items-center gap-2 justify-end mb-6";
  const messageStyles = "bg-blue-600 text-white py-2.5 px-5 rounded-2xl rounded-tr-none break-words flex-shrink-0 max-w-[80%] shadow-sm text-sm";
  const avatarStyles = "bg-gradient-to-br from-blue-500 to-blue-600 shadow-md h-8 w-8 rounded-full text-white flex items-center justify-center text-xs font-medium";

  return (
    <div className={wrapperStyles}>
      <div className={messageStyles}>{props.message?.content}</div>
      <div className={avatarStyles}>YOU</div>
    </div>
  );
};

const CustomAssistantMessage = (props: AssistantMessageProps) => {
  const { icons } = useChatContext();
  const { message, isLoading, subComponent } = props;

  const avatarStyles = "bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md h-8 w-8 rounded-full text-white flex items-center justify-center";
  const messageStyles = "flex-1 min-w-0";
  const bubbleStyles = "px-5 py-3 rounded-2xl rounded-tl-none bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 shadow-sm text-zinc-800 dark:text-zinc-200 text-sm";

  const avatar = <div className={avatarStyles}><SparklesIcon className="h-4 w-4" /></div>;
  const rawContent = message?.content || "";
  const { cleanContent, events } = useMemo(() => extractDebugEventsFromContent(rawContent), [rawContent]);

  return (
    <div className="py-4 px-2 hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20 transition-colors rounded-xl -mx-2">
      <div className="flex items-start gap-3">
        {!subComponent && avatar}
        <div className={messageStyles}>
          {/* Main Response Bubble */}
          {(cleanContent || isLoading) && (
            <div className={bubbleStyles}>
              {cleanContent ? (
                <Markdown content={cleanContent} />
              ) : (
                <div className="flex items-center gap-2 text-zinc-400 italic">
                  Thinking...
                </div>
              )}
            </div>
          )}
          
          {/* Loading Indicator (if no content yet but loading) */}
          {isLoading && !cleanContent && icons.spinnerIcon}

          {/* Developer Console */}
          {(events.length > 0 || isLoading) && (
             <DebugDetailsPanel events={events} isStreaming={isLoading} />
          )}
          
          <div className="mt-2">{subComponent}</div>
        </div>
      </div>
    </div>
  );
};

const CustomInput = ({ inProgress, onSend, isVisible }: InputProps) => {
  const handleSubmit = (value: string) => {
    if (value.trim()) onSend(value);
  };

  return (
    <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-950 backdrop-blur-sm sticky bottom-0 z-20">
      <div className="relative flex items-end gap-2 bg-zinc-50 dark:bg-zinc-900 rounded-2xl p-2 border border-zinc-200 dark:border-zinc-800 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500/20 transition-all shadow-sm">
        <textarea
          disabled={inProgress}
          placeholder="Send a message..."
          className="flex-1 bg-transparent border-none focus:outline-none px-3 py-2 text-zinc-900 dark:text-white placeholder-zinc-400 resize-none min-h-[44px] max-h-32"
          rows={1}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e.currentTarget.value);
              e.currentTarget.value = '';
            }
          }}
        />
        <button 
          disabled={inProgress}
          className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md active:scale-95"
          onClick={(e) => {
            const input = e.currentTarget.previousElementSibling as HTMLTextAreaElement;
            handleSubmit(input.value);
            input.value = '';
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.89 28.89 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
          </svg>
        </button>
      </div>
      <p className="text-[10px] text-zinc-400 text-center mt-2 font-medium">Powered by CopilotKit</p>
    </div>
  );
};

const DebugInspector = () => {
  const [raw, setRaw] = useState<string>("");
  const parsed = useMemo(() => extractDebugEventsFromContent(raw), [raw]);
  const events = parsed.events;

  return (
    <div className="mx-auto w-full max-w-4xl px-4">
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <div className="p-1 bg-indigo-100 dark:bg-indigo-900/30 rounded">
              <WrenchScrewdriverIcon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Stream Debugger</h3>
          </div>
          <div className="text-[10px] text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 font-mono">
             Paste data: {"{...}"} lines
          </div>
        </div>
        <div className="p-4 space-y-4">
          <div className="relative">
            <textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder='Paste your raw stream here to visualize it...'
              className="w-full h-32 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs font-mono focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all resize-none"
            />
            <div className="absolute bottom-2 right-2">
               <button 
                 onClick={() => setRaw('')} 
                 className="text-[10px] text-zinc-400 hover:text-red-500 transition-colors px-2 py-1 bg-white dark:bg-zinc-900 rounded border border-zinc-200 dark:border-zinc-700 shadow-sm"
               >
                 Clear
               </button>
            </div>
          </div>
          
          {events.length > 0 ? (
            <DebugDetailsPanel events={events} />
          ) : (
            <div className="text-center py-8 border-2 border-dashed border-zinc-100 dark:border-zinc-800 rounded-lg">
               <p className="text-xs text-zinc-400">No events parsed yet.</p>
            </div>
          )}
        </div>
      </div>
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
    <div className="relative min-h-screen bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 font-sans">
      <div className="py-8">
        <div className="mx-auto max-w-4xl px-4 mb-8 text-center">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
            Agent Dev Console
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto">
            Real-time introspection of your agent's thoughts, steps, tool calls, and errors.
          </p>
        </div>
        
        <div className="mb-8">
          <DebugInspector />
        </div>
        
        <div className="mx-auto max-w-4xl px-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-950 shadow-xl ring-1 ring-zinc-900/5">
            <CopilotChat
              className="h-[80vh]"
              labels={{
                title: "Agent Session",
                initial: "Ready to debug. Send a message to start tracing.",
              }}
              UserMessage={CustomUserMessage}
              AssistantMessage={CustomAssistantMessage}
              Input={CustomInput}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
