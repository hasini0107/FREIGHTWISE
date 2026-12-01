import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page render error:', error, info);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="max-w-xl mx-auto p-8 text-center bg-[#131722] rounded-xl border border-hairline text-mist">
          <h3 className="text-base font-semibold text-frost">This page could not be displayed</h3>
          <p className="text-xs mt-1">Please go back and try again.</p>
          <button
            onClick={() => this.props.onReset && this.props.onReset()}
            className="mt-4 px-4 py-2 rounded-lg bg-[#eef0f5] text-[#090b10] text-xs font-medium"
          >
            Back to Command Centre
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
