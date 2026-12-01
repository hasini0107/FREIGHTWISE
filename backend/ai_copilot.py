"""
FREIGHTWISE - Maritime Operations Assistant (Compatibility Re-export)
Re-exports answer_maritime_query from maritime_assistant.py for backwards compatibility.
"""

from maritime_assistant import answer_maritime_query, PORT_SPECS, VESSEL_SPECS, ORIGIN_ROUTES

__all__ = ['answer_maritime_query', 'PORT_SPECS', 'VESSEL_SPECS', 'ORIGIN_ROUTES']
