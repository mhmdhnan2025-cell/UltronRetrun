// Interactive System Health & Diagnostics Flyout
// Displays real-time status and actionable controls for Microphone, Audio Output, and Network Latency
import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Activity,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Play,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { SystemHealthState } from '../types';
import { systemHealthManager } from '../services/systemHealthManager';

interface SystemHealthPopoverProps {
  health: SystemHealthState;
  onClose: () => void;
}

export const SystemHealthPopover: React.FC<SystemHealthPopoverProps> = ({
  health,
  onClose,
}) => {
  const [testingAudio, setTestingAudio] = useState(false);
  const [requestingMic, setRequestingMic] = useState(false);
  const [testingPing, setTestingPing] = useState(false);

  const handleTestAudio = async () => {
    setTestingAudio(true);
    await systemHealthManager.testAudioOutput();
    setTimeout(() => setTestingAudio(false), 600);
  };

  const handleRequestMic = async () => {
    setRequestingMic(true);
    await systemHealthManager.requestMicrophonePermission();
    setRequestingMic(false);
  };

  const handleRetestPing = async () => {
    setTestingPing(true);
    await systemHealthManager.verifyNetworkLatency();
    setTestingPing(false);
  };

  const handleVerifyAll = async () => {
    await systemHealthManager.verifyAll();
  };

  const getBadgeClass = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'warning':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'error':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      case 'checking':
      default:
        return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
    }
  };

  return (
    <div
      id="system-health-popover"
      className="absolute top-full left-0 mt-2 z-50 w-[380px] sm:w-[440px] rounded-2xl bg-[#0F0F12]/95 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/80 p-4 text-white animate-in fade-in zoom-in-95 duration-200"
    >
      {/* Popover Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-white/80">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">System Health Diagnostics</h3>
            <p className="text-[11px] text-white/50">Microphone, Audio Output & Network Latency</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleVerifyAll}
            disabled={health.isChecking}
            className="p-1.5 rounded-lg hover:bg-white/[0.08] text-white/60 hover:text-white transition-colors disabled:opacity-50"
            title="Re-run Full Diagnostics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${health.isChecking ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/[0.08] text-white/60 hover:text-white transition-colors"
            title="Close Diagnostics"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Action Banner if Action is Needed */}
      {health.actionRequired && (
        <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <span className="font-semibold block text-amber-300">Attention Recommended</span>
            <p className="text-[11px] text-amber-200/80 leading-relaxed mt-0.5">{health.summary}</p>
          </div>
          {health.primaryAction && (
            <button
              onClick={() => {
                if (health.primaryAction?.type === 'request_mic') handleRequestMic();
                else if (health.primaryAction?.type === 'resume_audio') handleTestAudio();
                else if (health.primaryAction?.type === 'retry_network') handleRetestPing();
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-semibold text-amber-200 active:scale-95 transition-all whitespace-nowrap self-center"
            >
              {health.primaryAction.label}
            </button>
          )}
        </div>
      )}

      {/* Diagnostics List */}
      <div className="mt-3 space-y-2.5">
        {/* 1. Microphone Diagnostic Item */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/10 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`p-2 rounded-lg border ${
                  health.microphone.status === 'healthy'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : health.microphone.status === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                }`}
              >
                {health.microphone.status === 'error' ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white/90">Microphone Input</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded border uppercase ${getBadgeClass(
                      health.microphone.status
                    )}`}
                  >
                    {health.microphone.status}
                  </span>
                </div>
                <p className="text-[11px] text-white/50 truncate max-w-[220px]">
                  {health.microphone.deviceName}
                </p>
                <p className="text-[11px] text-white/70 leading-normal pt-1">
                  {health.microphone.actionableTip}
                </p>
              </div>
            </div>

            {/* Quick action button */}
            {health.microphone.canRequestPermission && (
              <button
                onClick={handleRequestMic}
                disabled={requestingMic}
                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-medium text-white transition-all active:scale-95 flex-shrink-0"
              >
                {requestingMic ? 'Requesting...' : 'Grant Access'}
              </button>
            )}
          </div>
        </div>

        {/* 2. Audio Output Diagnostic Item */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/10 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`p-2 rounded-lg border ${
                  health.audioOutput.status === 'healthy'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : health.audioOutput.status === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                }`}
              >
                {health.audioOutput.status === 'error' ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white/90">Audio Output</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded border uppercase ${getBadgeClass(
                      health.audioOutput.status
                    )}`}
                  >
                    {health.audioOutput.status}
                  </span>
                </div>
                <p className="text-[11px] text-white/50 truncate max-w-[220px]">
                  {health.audioOutput.deviceName}
                </p>
                <p className="text-[11px] text-white/70 leading-normal pt-1">
                  {health.audioOutput.actionableTip}
                </p>
              </div>
            </div>

            {/* Quick test chime button */}
            <button
              onClick={handleTestAudio}
              disabled={testingAudio}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-medium text-white transition-all active:scale-95 flex-shrink-0"
              title="Play pleasant chime to verify sound"
            >
              <Play className={`w-3 h-3 ${testingAudio ? 'text-emerald-400 animate-pulse' : 'text-white/70'}`} />
              <span>{testingAudio ? 'Playing...' : 'Test Sound'}</span>
            </button>
          </div>
        </div>

        {/* 3. Network Latency Diagnostic Item */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/10 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`p-2 rounded-lg border ${
                  health.network.status === 'healthy'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : health.network.status === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                }`}
              >
                {health.network.status === 'error' ? (
                  <WifiOff className="w-4 h-4" />
                ) : (
                  <Activity className="w-4 h-4" />
                )}
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white/90">Network Round-Trip</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded border uppercase ${getBadgeClass(
                      health.network.status
                    )}`}
                  >
                    {health.network.latencyMs ? `${health.network.latencyMs}ms` : health.network.status}
                  </span>
                </div>
                <p className="text-[11px] text-white/50">
                  Quality:{' '}
                  <span className="capitalize text-white/80 font-medium">
                    {health.network.quality}
                  </span>
                </p>
                <p className="text-[11px] text-white/70 leading-normal pt-1">
                  {health.network.actionableTip}
                </p>
              </div>
            </div>

            {/* Quick Ping test button */}
            <button
              onClick={handleRetestPing}
              disabled={testingPing}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-medium text-white transition-all active:scale-95 flex-shrink-0"
              title="Ping server to measure real-time latency"
            >
              <Zap className={`w-3 h-3 ${testingPing ? 'text-cyan-400 animate-spin' : 'text-white/70'}`} />
              <span>{testingPing ? 'Testing...' : 'Ping'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer Timestamp */}
      <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-white/40 font-mono">
        <span>
          Checked:{' '}
          {health.lastChecked
            ? new Date(health.lastChecked).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            : 'Pending'}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          Continuous Real-Time Monitoring
        </span>
      </div>
    </div>
  );
};
